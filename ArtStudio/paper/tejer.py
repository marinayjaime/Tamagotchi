"""Teje campos grandes con pinceladas de las láminas de Codex: junta retales por la línea donde menos se nota (image quilting)."""
import numpy as np
from numba import njit


@njit(cache=True)
def _seam(cost):
    h, w = cost.shape
    e = cost.copy()
    for y in range(1, h):
        for x in range(w):
            a = e[y - 1, x]
            if x > 0 and e[y - 1, x - 1] < a: a = e[y - 1, x - 1]
            if x < w - 1 and e[y - 1, x + 1] < a: a = e[y - 1, x + 1]
            e[y, x] += a
    path = np.zeros(h, np.int64)
    path[h - 1] = np.argmin(e[h - 1])
    for y in range(h - 2, -1, -1):
        x = path[y + 1]; best = x
        for k in (x - 1, x + 1):
            if 0 <= k < w and e[y, k] < e[y, best]: best = k
        path[y] = best
    return path


@njit(cache=True)
def _quilt(src, spots, H, W, block, over, tries, seed):
    np.random.seed(seed)
    out = np.zeros((H, W, 3), np.float32)
    step = block - over
    for by in range(0, H - over, step):
        for bx in range(0, W - over, step):
            h, w = min(block, H - by), min(block, W - bx)
            best, bc, bf = 0, 1e18, False
            for t in range(tries):
                k = np.random.randint(len(spots)); flip = np.random.random() < .5
                sy, sx = spots[k]; c = 0.
                for y in range(0, h, 2):
                    for x in range(0, w, 2):
                        if (by > 0 and y < over) or (bx > 0 and x < over):
                            xx = sx + (block - 1 - x if flip else x)
                            for q in range(3):
                                d = out[by + y, bx + x, q] - src[sy + y, xx, q]; c += d * d
                    if c > bc: break
                if c < bc: best, bc, bf = k, c, flip
            sy, sx = spots[best]
            patch = np.empty((h, w, 3), np.float32)
            for y in range(h):
                for x in range(w):
                    xx = sx + (block - 1 - x if bf else x)
                    for q in range(3): patch[y, x, q] = src[sy + y, xx, q]
            keep = np.ones((h, w), np.float32)
            if bx > 0:
                cost = np.zeros((h, min(over, w)), np.float32)
                for y in range(h):
                    for x in range(cost.shape[1]):
                        for q in range(3): cost[y, x] += (out[by + y, bx + x, q] - patch[y, x, q]) ** 2
                p = _seam(cost)
                for y in range(h):
                    for x in range(cost.shape[1]): keep[y, x] = min(keep[y, x], min(1., max(0., (x - p[y] + 2) / 4)))
            if by > 0:
                cost = np.zeros((w, min(over, h)), np.float32)
                for x in range(w):
                    for y in range(cost.shape[1]):
                        for q in range(3): cost[x, y] += (out[by + y, bx + x, q] - patch[y, x, q]) ** 2
                p = _seam(cost)
                for x in range(w):
                    for y in range(cost.shape[1]): keep[y, x] = min(keep[y, x], min(1., max(0., (y - p[x] + 2) / 4)))
            for y in range(h):
                for x in range(w):
                    for q in range(3): out[by + y, bx + x, q] += (patch[y, x, q] - out[by + y, bx + x, q]) * keep[y, x]
    return out


def weave(src, mask, H, W, block=64, over=22, tries=120, seed=3):
    """`src`: imagen 0-1; `mask`: de dónde se puede coger. Solo valen los retales que caen enteros dentro."""
    m = (~mask).astype(np.int64); s = np.pad(m, ((1, 0), (1, 0))).cumsum(0).cumsum(1)
    bad = s[block:, block:] - s[:-block, block:] - s[block:, :-block] + s[:-block, :-block]
    limit = 0
    spots = np.argwhere(bad <= limit)
    while len(spots) < 60 and limit < block * block * .25:
        limit = limit * 2 + 8; spots = np.argwhere(bad <= limit)
    if not len(spots): raise ValueError('sin retales')
    return _quilt(src.astype(np.float32), spots, H, W, block, over, tries, seed)
