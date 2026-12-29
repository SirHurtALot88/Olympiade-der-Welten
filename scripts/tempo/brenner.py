# Bremst EINEN Kern wie den schwachen Serverkern: läuft mit Echtzeit-Vorrang in jedem 10-ms-Takt `anteil` lang und verdrängt
# so alles andere auf diesem Kern, egal wie viele Prozesse dort rechnen. Aufruf (root): python3 -I brenner.py <kern> <anteil>
import os, sys, time
kern, anteil = int(sys.argv[1]), float(sys.argv[2])
os.sched_setaffinity(0, {kern})
os.sched_setscheduler(0, os.SCHED_FIFO, os.sched_param(10))
TAKT = 0.010
ende = time.monotonic() + float(os.environ.get("BRENNER_HOECHSTENS_S", "14400"))
while time.monotonic() < ende:
    start = time.monotonic()
    while time.monotonic() - start < TAKT * anteil:
        pass
    time.sleep(TAKT * (1 - anteil))
