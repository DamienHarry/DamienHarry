import io
import math
import unittest
from fractions import Fraction
from transects import compare_sites, load_sites, rarefied

class EcologyTests(unittest.TestCase):
    def test_enumerated_rarefaction(self):
        for counts in ([1,1],[2,2,1],[0,3,4],[12,5,1]):
            n=sum(counts)
            for m in range(n+1):
                exact=sum(1-Fraction(math.comb(n-k,m) if n-k>=m else 0,math.comb(n,m)) for k in counts)
                self.assertAlmostEqual(rarefied(counts,m),float(exact))
    def test_effort_effect_and_empty_site(self):
        sites=load_sites(io.StringIO("site,taxon,count\nA,x,2\nA,x,2\nB,x,2\nC,y,0\n"))
        r=compare_sites(sites)
        self.assertAlmostEqual(r["pairs"][0]["bray_curtis_counts"],1/3)
        self.assertEqual(r["pairs"][0]["bray_curtis_proportions"],0)
        self.assertIsNone(r["sites"]["C"]["shannon_nats"])
        with self.assertRaises(ValueError): compare_sites(sites,3)
if __name__=="__main__": unittest.main()
