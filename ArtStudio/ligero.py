"""Aligera mallas sin que se note: quita los triángulos que no cambian ni la silueta ni el color."""
import ctypes as ct
import numpy as np
import meshoptimizer as mo
from meshoptimizer._loader import lib

P, Z = ct.c_void_p, ct.c_size_t
_run = lib.meshopt_simplifyWithAttributes; _run.restype = Z
_run.argtypes = [P, P, Z, P, Z, Z, P, Z, P, Z, P, Z, ct.c_float, ct.c_uint, P]

def slim(v, n, c, f, more=None, error=.004, keep=.1, normal=.12):
    """`error` en metros; `more`: otras columnas que tampoco deben notarse (sombra de rincón, luz, balanceo). Devuelve los triángulos que quedan (los vértices sobrantes los quita `compact`)."""
    f = np.ascontiguousarray(f, np.uint32).ravel()
    if len(f) < 60: return f.reshape(-1, 3)
    v = np.ascontiguousarray(v, 'f4'); out = np.zeros(len(f), np.uint32); a = np.ascontiguousarray(np.column_stack([n, c]+([more] if more is not None else [])), 'f4'); m = a.shape[1]; w = np.array([normal]*3+[1.]*3+[.6]*(m-6), 'f4')*.06
    k = _run(out.ctypes.data, f.ctypes.data, len(f), v.ctypes.data, len(v), 12, a.ctypes.data, 4*m, w.ctypes.data, m, None, int(len(f)*keep)//3*3, error, mo.SIMPLIFY_ERROR_ABSOLUTE, None)
    return out[:k].reshape(-1, 3)
def compact(f):
    """Vértices que se siguen usando y triángulos renumerados."""
    u, i = np.unique(f, return_inverse=True); return u, i.reshape(-1, 3)
