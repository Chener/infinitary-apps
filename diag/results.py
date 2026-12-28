import glob, sys, xml.etree.ElementTree as E
for f in sorted(glob.glob("android/app/build/test-results/testDebugUnitTest/*.xml")):
    for c in E.parse(f).getroot().iter("testcase"):
        bad = c.find("failure")
        if bad is None: bad = c.find("error")
        words = "" if bad is None else (bad.get("message") or bad.text or "").strip().split("\n")[0][:260]
        print("%s | %s | %s.%s | %ss %s" % (sys.argv[1], "FAIL" if bad is not None else ("SKIP" if c.find("skipped") is not None else "PASS"), c.get("classname").split(".")[-1], c.get("name"), c.get("time"), words))
