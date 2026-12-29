"""Solve small rational systems Ax=b and return an independently checkable witness."""
import argparse
import json
import re
import sys
from fractions import Fraction as F


MAX_BYTES = 256 * 1024
CELL = re.compile(r"[+-]?(?:[0-9]+/[0-9]+|(?:[0-9]+(?:\.[0-9]*)?|\.[0-9]+)(?:[eE]([+-]?[0-9]+))?)")


def parse_cell(value):
    if type(value) is str:
        value = value.strip()
        match = CELL.fullmatch(value) if len(value) <= 320 else None
        if not match or (match[1] and abs(int(match[1])) > 150):
            raise ValueError("Use bounded integer, decimal, or fraction text")
    elif type(value) is not int:
        raise ValueError("Use integers or quoted exact values such as 1/3 or 0.1.")
    result = F(value)
    if max(result.numerator.bit_length(), result.denominator.bit_length()) > 512:
        raise ValueError("Each input value must fit a 512-bit numerator and denominator")
    return result


def read_matrix(inline, path):
    if path is not None and inline is not None:
        raise ValueError("Use a matrix argument or --file, not both")
    if path is not None:
        with open(path, "rb") as stream:
            raw = stream.read(MAX_BYTES + 1)
    elif inline is not None:
        raw = inline.encode("utf-8")
    else:
        raw = sys.stdin.buffer.read(MAX_BYTES + 1)
    if len(raw) > MAX_BYTES:
        raise ValueError("Use a matrix file no larger than 256 KiB")
    return json.loads(raw.decode("utf-8-sig"))


def solve(rows):
    if not isinstance(rows, list) or not rows or not isinstance(rows[0],list):
        raise ValueError("Provide a nonempty augmented matrix.")
    m, width = len(rows), len(rows[0])
    n = width - 1
    if not (1 <= m <= 32 and 1 <= n <= 32):
        raise ValueError("Use 1–32 equations and variables.")
    if any(not isinstance(row,list) or len(row)!=width for row in rows):
        raise ValueError("Rows must have equal length.")
    a = [[parse_cell(x) for x in row] for row in rows]
    transform = [[F(i==j) for j in range(m)] for i in range(m)]
    trace, pivots = [], []
    for col in range(n):
        r = len(pivots)
        pivot = next((i for i in range(r,m) if a[i][col]), None)
        if pivot is None:
            continue
        if r != pivot:
            for mat in (a,transform):
                mat[r],mat[pivot]=mat[pivot],mat[r]
            trace.append(["swap",r,pivot])
        factor = 1/a[r][col]
        if factor != 1:
            for mat in (a,transform):
                mat[r]=[v*factor for v in mat[r]]
            trace.append(["scale",r,str(factor)])
        for i in range(m):
            if i==r or not a[i][col]:
                continue
            factor=-a[i][col]
            for mat in (a,transform):
                mat[i]=[x+factor*y for x,y in zip(mat[i],mat[r])]
            trace.append(["add",i,r,str(factor)])
        pivots.append(col)
    result={"rank_A":len(pivots),"pivot_columns":pivots,"reduced_augmented_rows":[list(map(str,row)) for row in a],"row_operations":trace}
    for i,row in enumerate(a):
        if not any(row[:-1]) and row[-1]:
            result.update(status="inconsistent",left_witness=[str(x/row[-1]) for x in transform[i]])
            return result
    free=[j for j in range(n) if j not in pivots]
    x=[F(0)]*n
    for i,j in enumerate(pivots):
        x[j]=a[i][-1]
    basis=[]
    for f in free:
        v=[F(0)]*n
        v[f]=F(1)
        for i,j in enumerate(pivots):
            v[j]=-a[i][f]
        basis.append(list(map(str,v)))
    result.update(status="affine" if free else "unique",particular=list(map(str,x)),nullspace=basis)
    return result


if __name__=="__main__":
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument("matrix",nargs="?",help="JSON augmented matrix, otherwise read standard input")
    parser.add_argument("--file", help="Read an augmented matrix JSON file")
    args=parser.parse_args()
    try:
        print(json.dumps(solve(read_matrix(args.matrix, args.file)),indent=2))
    except (OSError,ValueError,TypeError,ZeroDivisionError,RecursionError) as e:
        parser.exit(1,str(e)+"\n")
