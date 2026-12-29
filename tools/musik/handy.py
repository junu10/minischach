# Wie laut kommt ein Stück aus einem Handy-Lautsprecher? (alles unter etwa 350 Hz fehlt dort fast ganz)
import sys;from studio import *;from mess import lade,baender
def handy(x):y=hp(hp(x,320,2),180,2);return brett(y,PeakFilter(cutoff_frequency_hz=1600,gain_db=5,q=.6))
if __name__=='__main__':
    for f in sys.argv[1:]:
        x=lade(f);y=handy(x);n=len(x)//8;print('%-26s voll %.1f  Handy %.1f  |'%(f.split('/')[-1],laut(x),laut(y)),' '.join('%.1f'%laut(y[i*n:(i+1)*n]) for i in range(8)))
