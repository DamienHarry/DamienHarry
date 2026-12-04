import random
import unittest
from fractions import Fraction as F
from matrix_witness import solve

class CertificateTests(unittest.TestCase):
    def test_random_systems(self):
        rng=random.Random(42)
        for _ in range(120):
            m,n=rng.randint(1,5),rng.randint(1,5)
            rows=[[rng.randint(-3,3) for _ in range(n+1)] for _ in range(m)]
            ans=solve(rows)
            if ans["status"]=="inconsistent":
                y=list(map(F,ans["left_witness"]))
                self.assertEqual([sum(y[i]*rows[i][j] for i in range(m)) for j in range(n+1)],[0]*n+[1])
            else:
                vectors=[ans["particular"]]+ans["nullspace"]
                self.assertEqual(len(vectors)-1,n-ans["rank_A"])
                for k,v in enumerate(vectors):
                    self.assertEqual([sum(a*F(b) for a,b in zip(row[:-1],v)) for row in rows],
                                     [r[-1] if k==0 else 0 for r in rows])
    def test_fractional_and_zero(self):
        self.assertEqual(solve([["1/3","0.1"]])["particular"],["3/10"])
        self.assertEqual(solve([[0,0]])["nullspace"],[["1"]])
        self.assertEqual(solve([[0,1]])["left_witness"],["1"])
        with self.assertRaises(ValueError):
            solve([[0.2,1]])
if __name__=="__main__":
    unittest.main()
