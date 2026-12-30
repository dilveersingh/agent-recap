"""Zstandard frames (RFC 8878) for Python versions without compression.zstd."""

import io

_LL = [(n, 0) for n in range(16)] + [
    (16, 1), (18, 1), (20, 1), (22, 1), (24, 2), (28, 2), (32, 3), (40, 3), (48, 4), (64, 6),
    *((1 << n, n) for n in range(7, 17)),
]
_ML = [(n + 3, 0) for n in range(32)] + [
    (35, 1), (37, 1), (39, 1), (41, 1), (43, 2), (47, 2), (51, 3), (59, 3), (67, 4), (83, 4), (99, 5),
    *((3 + (1 << n), n) for n in range(7, 17)),
]


def _fse_table(counts, log):
    size = 1 << log
    symbols = [0] * size
    high = size - 1
    for symbol, count in enumerate(counts):
        if count == -1:
            symbols[high] = symbol
            high -= 1
    at = 0
    for symbol, count in enumerate(counts):
        for _ in range(count):
            symbols[at] = symbol
            at = (at + (size >> 1) + (size >> 3) + 3) & (size - 1)
            while at > high:
                at = (at + (size >> 1) + (size >> 3) + 3) & (size - 1)
    seen = [abs(count) for count in counts]
    table = []
    for symbol in symbols:
        n = seen[symbol]
        seen[symbol] += 1
        bits = log - n.bit_length() + 1
        table.append((symbol, bits, (n << bits) - size))
    return table, log


_DEFAULTS = (
    _fse_table([4, 3] + [2] * 11 + [1] * 3 + [2] * 9 + [3, 2] + [1] * 5 + [-1] * 4, 6),
    _fse_table([1] * 6 + [2] * 3 + [1] * 15 + [-1] * 5, 5),
    _fse_table([1, 4, 3] + [2] * 6 + [1] * 37 + [-1] * 7, 6),
)


def _fse_header(data, pos, max_log, max_symbols):
    bits = int.from_bytes(data[pos:pos + 160], "little")
    log = (bits & 15) + 5
    if log > max_log:
        raise ValueError("bad table size")
    at, left, counts = 4, 1 << log, []
    while left > 0:
        width = (left + 1).bit_length()
        value = bits >> at & ((1 << width) - 1)
        low = (1 << width - 1) - 1
        spare = (1 << width) - 2 - left
        if value & low < spare:
            value &= low
            at += width - 1
        else:
            at += width
            if value > low:
                value -= spare
        counts.append(value - 1)
        left -= abs(value - 1)
        if value == 1:
            while True:
                zeros = bits >> at & 3
                at += 2
                counts += [0] * zeros
                if zeros < 3:
                    break
        if len(counts) > max_symbols:
            raise ValueError("bad table")
    end = pos + (at + 7 >> 3)
    if left or end > len(data):
        raise ValueError("bad table")
    return _fse_table(counts, log), end


class _Bits:
    """Entropy streams are read from their last bit backwards."""

    def __init__(self, data):
        if not data or not data[-1]:
            raise ValueError("bad stream")
        self.data = data
        self.at = len(data) * 8 - 9 + data[-1].bit_length()
        self.value = self.count = 0

    def fill(self):
        start = max(0, (self.at - 56) // 8 * 8)
        width = self.at - start
        chunk = int.from_bytes(self.data[start >> 3:self.at + 7 >> 3], "little")
        self.value = (self.value & (1 << self.count) - 1) << width | chunk & (1 << width) - 1
        self.count += width
        self.at = start

    def left(self):
        return self.at + self.count

    def read(self, width):
        if self.count < width:
            self.fill()
            if self.count < width:
                raise ValueError("truncated stream")
        self.count -= width
        return self.value >> self.count & (1 << width) - 1


def _huffman_table(data, pos):
    head = data[pos]
    pos += 1
    if head >= 128:
        total = head - 127
        end = pos + (total + 1) // 2
        weights = [n for byte in data[pos:end] for n in (byte >> 4, byte & 15)][:total]
    else:
        end = pos + head
        (table, log), start = _fse_header(data[:end], pos, 6, 256)
        bits = _Bits(data[start:end])
        states = [bits.read(log), bits.read(log)]
        weights = []
        side = 0
        while len(weights) < 255:
            symbol, width, base = table[states[side]]
            weights.append(symbol)
            if bits.left() < width:
                weights.append(table[states[1 - side]][0])
                break
            states[side] = base + bits.read(width)
            side = 1 - side
    if end > len(data):
        raise ValueError("truncated tree")
    used = sum(1 << w - 1 for w in weights if w)
    depth = used.bit_length()
    rest = (1 << depth) - used
    if not used or depth > 11 or rest & rest - 1:
        raise ValueError("bad tree")
    weights.append(rest.bit_length())
    table = []
    for weight in range(1, depth + 1):
        for symbol, w in enumerate(weights):
            if w == weight:
                table += [(symbol, depth + 1 - weight)] * (1 << weight - 1)
    return (table, depth), end


def _huffman_stream(data, count, tree):
    table, depth = tree
    mask = (1 << depth) - 1
    bits = _Bits(data)
    out = bytearray()
    value = have = 0
    for _ in range(count):
        if have < depth and bits.at:
            bits.fill()
            value, have = bits.value, bits.count
        index = value >> have - depth if have >= depth else value << depth - have
        symbol, used = table[index & mask]
        have -= used
        if have < 0:
            raise ValueError("truncated stream")
        bits.count = have
        out.append(symbol)
    if bits.left():
        raise ValueError("bad stream")
    return out


def _literals(data, tree):
    kind, form = data[0] & 3, data[0] >> 2 & 3
    if kind < 2:
        width = (1, 2, 1, 3)[form]
        size = int.from_bytes(data[:width], "little") >> (4 if form & 1 else 3)
        end = width + (1 if kind else size)
        body = data[width:end]
        if len(body) != end - width:
            raise ValueError("truncated literals")
        return (body * size if kind else body), end, tree
    width, bits = ((3, 10), (3, 10), (4, 14), (5, 18))[form]
    head = int.from_bytes(data[:width], "little") >> 4
    size, packed = head & (1 << bits) - 1, head >> bits
    pos, end = width, width + packed
    if end > len(data):
        raise ValueError("truncated literals")
    if kind == 2:
        tree, pos = _huffman_table(data[:end], pos)
    if tree is None:
        raise ValueError("missing tree")
    if not form:
        return _huffman_stream(data[pos:end], size, tree), end, tree
    body, part = bytearray(), (size + 3) // 4
    jumps = [int.from_bytes(data[pos + i:pos + i + 2], "little") for i in (0, 2, 4)]
    pos += 6
    for n in jumps:
        body += _huffman_stream(data[pos:pos + n], part, tree)
        pos += n
    body += _huffman_stream(data[pos:end], size - 3 * part, tree)
    return body, end, tree


def _block(data, out, start, state, limit):
    literals, pos, state["tree"] = _literals(data, state["tree"])
    count = data[pos]
    pos += 1
    if count == 255:
        count = int.from_bytes(data[pos:pos + 2], "little") + 0x7F00
        pos += 2
    elif count > 127:
        count = (count - 128 << 8) + data[pos]
        pos += 1
    if not count:
        out += literals
        return
    modes = data[pos]
    pos += 1
    tables = state["tables"]
    for i, (shift, log, symbols) in enumerate(((6, 9, 36), (4, 8, 32), (2, 9, 53))):
        mode = modes >> shift & 3
        if mode == 0:
            tables[i] = _DEFAULTS[i]
        elif mode == 1:
            tables[i] = [(data[pos], 0, 0)], 0
            pos += 1
        elif mode == 2:
            tables[i], pos = _fse_header(data, pos, log, symbols)
        elif tables[i] is None:
            raise ValueError("missing table")
    (ll_table, ll_log), (of_table, of_log), (ml_table, ml_log) = tables
    bits = _Bits(data[pos:])
    read = bits.read
    ll_state, of_state, ml_state = read(ll_log), read(of_log), read(ml_log)
    recent = state["recent"]
    used = 0
    for i in range(count):
        code, of_bits, of_base = of_table[of_state]
        offset = (1 << code) + read(code)
        code, ml_bits, ml_base = ml_table[ml_state]
        length, extra = _ML[code]
        length += read(extra)
        code, ll_bits, ll_base = ll_table[ll_state]
        run, extra = _LL[code]
        run += read(extra)
        if i < count - 1:
            ll_state = ll_base + read(ll_bits)
            ml_state = ml_base + read(ml_bits)
            of_state = of_base + read(of_bits)
        if offset > 3:
            offset -= 3
            recent[:] = offset, recent[0], recent[1]
        else:
            index = offset - 1 + (not run)
            offset = recent[index] if index < 3 else recent[0] - 1
            if index:
                recent[:] = (offset, recent[0], recent[2] if index == 1 else recent[1])
        if used + run > len(literals):
            raise ValueError("bad sequence")
        out += literals[used:used + run]
        used += run
        source = len(out) - offset
        if offset < 1 or source < start or len(out) + length > limit:
            raise ValueError("bad match")
        chunk = out[source:source + length]
        if len(chunk) < length:
            chunk = (chunk * (length // len(chunk) + 1))[:length]
        out += chunk
    if bits.left():
        raise ValueError("bad sequences")
    out += literals[used:]


def decompress(data, limit):
    """Return the decoded frames. Raise ValueError if damaged or longer than limit."""
    try:
        from compression import zstd
    except ImportError:
        return _decompress(data, limit)
    try:
        with zstd.open(io.BytesIO(data)) as file:
            out = file.read(limit + 1)
    except (OSError, EOFError, zstd.ZstdError) as exc:
        raise ValueError("damaged data") from exc
    if len(out) > limit:
        raise ValueError("too long")
    return out


def _decompress(data, limit):
    out = bytearray()
    pos = 0
    try:
        while pos < len(data):
            magic = int.from_bytes(data[pos:pos + 4], "little")
            pos += 4
            if magic & ~15 == 0x184D2A50:
                pos += 4 + int.from_bytes(data[pos:pos + 4], "little")
                continue
            head = data[pos]
            if magic != 0xFD2FB528 or head & 11:  # Reserved bit, or an external dictionary.
                raise ValueError("unsupported frame")
            single = head >> 5 & 1
            pos += 2 - single + ((single, 2, 4, 8)[head >> 6])
            start = len(out)
            state = {"tree": None, "tables": [None] * 3, "recent": [1, 4, 8]}
            last = 0
            while not last:
                if pos + 3 > len(data):
                    raise ValueError("truncated frame")
                block = int.from_bytes(data[pos:pos + 3], "little")
                pos += 3
                last, kind, size = block & 1, block >> 1 & 3, block >> 3
                body = data[pos:pos + (1 if kind == 1 else size)]
                if kind == 3 or len(body) < (1 if kind == 1 else size):
                    raise ValueError("bad block")
                pos += len(body)
                if kind == 2:
                    _block(body, out, start, state, limit)
                else:
                    out += body * size if kind else body
                if len(out) > limit:
                    raise ValueError("too long")
            pos += 4 * (head >> 2 & 1)
    except IndexError:
        raise ValueError("damaged data") from None
    return bytes(out)
