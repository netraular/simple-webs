# `auroras.json` — data sources

Generated with `build-auroras.mjs` (in this same directory). Used by
`pages/auroras.html`. Checks: `node test-auroras.mjs`.

**No value is invented or interpolated** except for two things, both marked
as such on the page: the AACGM latitude of an arbitrary point (interpolated on
an official grid, error < 0.2° for the cities in the list) and the assumptions
for cycle 26, which has not yet begun.

---

## Summary

| Field | What it is | Source | From |
|---|---|---|---|
| `kp` | Kp for each 3 h interval, in thirds (`48 + thirds` per character, 8 per day) | GFZ Potsdam | 1932-01-01 |
| `dst` | Lowest hourly Dst of the day, **only days ≤ −100 nT** | WDC Kyoto | 1957-01-01 |
| `sn`, `snSuave` | Sunspot number, monthly and 13-month smoothed (v2.0) | SILSO | 1932-01 |
| `ciclos` | Minimum, maximum and end of each cycle with Kp (16–25) | calculated from `snSuave` | — |
| `prediccion` | Monthly forecast for cycle 25 with its margin | NOAA SWPC | 2026-03 |
| `ciclo26` | Assumptions for cycle 26 (dates and strength) | set by hand, see below | — |
| `aacgm` | Global 5° × 10° grid of AACGM-v2 latitude at 110 km | Dartmouth | — |

---

## Kp — GFZ Potsdam

`https://kp.gfz.de/app/files/Kp_ap_Ap_SN_F107_since_1932.txt` (CC BY 4.0).
Definitive planetary index since 1932; the last ~30 days are *quick-look*
(column D = 0) and GFZ replaces them when it publishes the definitive values. The script
aborts if a day is missing or if a value is not an exact third.

The page recalculates the **ap** of each interval with Bartels' fixed table and, from that,
the daily **Ap**. `test-auroras.mjs` checks it against the Ap column in the file
itself: it matches on every day to within ±1 because of rounding.

## Dst — World Data Center for Geomagnetism, Kyoto

`https://wdc.kugi.kyoto-u.ac.jp/dst_{final,provisional,realtime}/YYYYMM/index.html`.
One page per month. Each month is published in only one of the three folders:
final up to 2020, provisional from 2021 to July 2026 and real-time from August 2026. The
script tries all three in that order. The format is **fixed-width** (4
characters per hour, with no separator between values such as `-412-405`) and is read as such.

Only days with Dst ≤ −100 nT are included, the classic threshold for an intense storm
(Gonzalez et al. 1994). The page uses Dst for two things: ranking storms
in which Kp is already saturated at 9, and setting the threshold for low-latitude
places (see below).

Checks in the test: −589 nT on 14 Mar 1989 and −422 nT on 20 Nov 2003, the
figures published by Kyoto. May 2024 comes out at −406 (provisional; the rounded
figure in circulation is −412). The value of −518 also quoted for that
storm is SYM-H, not Dst.

## Sunspots — SILSO, Royal Observatory of Belgium

`https://www.sidc.be/SILSO/DATA/SN_m_tot_V2.0.txt` and `SN_ms_tot_V2.0.txt`.
Cycle minima and maxima are the extremes of the 13-month smoothed series that remain
extremes within ±48 months. They match the official SILSO table
(<https://www.sidc.be/SILSO/cyclesminmax>) for the maxima of cycles 19 to
25, and the test checks this. **Cycle 25 maximum: October 2024, 160.9**
(SILSO, <https://www.sidc.be/article/solar-cycle-25-reached-its-maximum-october-2024>).

## Cycle 25 forecast — NOAA SWPC

`https://services.swpc.noaa.gov/json/solar-cycle/predicted-solar-cycle.json`.
Monthly up to 2030-12, when the curve falls to 8 sunspots. The central value
and the margin (`low_ssn`, `high_ssn`) are stored.

## Cycle 26 — assumptions

NOAA does not yet publish a forecast for cycle 26. It says only that it will begin "between January
2029 and December 2032"
(<https://www.swpc.noaa.gov/products/solar-cycle-progression>). Published
forecasts:

| Source | Forecast |
|---|---|
| Rodríguez et al. 2024, *Solar Physics* (doi:10.1007/s11207-024-02361-4) | maximum 121 in Sep 2034 |
| Luo & Tan 2024 (arXiv 2402.13173) | begins ~2030, maximum 2035–36, ~133 |
| Javaraiah 2019 (arXiv 1904.11500) | minimum Oct 2031, maximum Mar 2036 |
| Wu & Qin 2021 (arXiv 2102.06001) | maximum 107 |
| Asikainen & Mantere 2023 (arXiv 2309.04208) | 25 ends in Sep 2029 ± 1.9 years; 26 "probably stronger" than 25 |
| Edmonds & Killen 2025 (arXiv 2510.14355) | atypical: ~50, start of a grand minimum |

The values adopted are the **minimum in 2030-12** (the bottom of the NOAA curve), the **maximum in
2035-06 ± 1.5 years**, which covers Sep 2034 to Mar 2036, and **120 sunspots, with a
range of 107 to 161**: from the lowest of the usual forecasts to a repeat of
cycle 25. The ~50 forecast falls outside the range and the page mentions it.

### Cycle strength

The days per year with Kp ≥ 7 in each complete cycle (17–24) track its sunspot
maximum with **r = 0.92**. Cycle 24, with 116 sunspots, had 18 days; the other
complete cycles, between 79 and 140. The page fits that line in the browser and
corrects the probability for each future month: if the expected cycle brings k times the
storms of the average of its analogues, P(at least one night) = 1 − (1 − p)^k.
For cycle 25 its actual maximum (161) is used, and for 26 the assumed one, with its
range.

---

## Geomagnetic latitude — AACGM-v2

The rules relating Kp to how far down the aurora reaches are in corrected
geomagnetic latitude. A centred dipole is wrong by up to 10° in Europe:
Madrid comes out at 43° dipole versus 33.4° AACGM. The page cannot calculate
AACGM, which involves spherical harmonics of order 10 on top of the IGRF, so the script
asks the official calculator
(<https://sdnet.thayer.dartmouth.edu/aacgm/aacgm_calc.php>, Shepherd 2014,
doi:10.1002/2014JA020264) for a grid of 33 × 36 nodes for 2026-01-01 at
110 km. That takes 12 requests of 100 points each.

Two quirks of the calculator that the script allows for:

- **An undefined point voids the entire request** (it returns nothing). Near the
  magnetic equator AACGM does not exist. The script splits those requests in half
  until it isolates the point, which is set to `null` (38 nodes, all tropical).
- An undefined point within a valid response comes out **with fewer columns**,
  so the table is not read in groups of five: each requested lat/lon pair is looked up.

The cities in the page's list are also requested exactly
(`aacgm.ciudades`). The test measures the error from interpolating the grid: < 0.2°.

The time of magnetic midnight is calculated with the centred dipole (2025 IGRF
pole, 80.8° N 72.7° W). That is sufficient for this purpose, because the error is a matter of minutes.

## From latitude to Kp threshold

NOAA SWPC rules, in geomagnetic latitude:

- **Edge of the oval**, aurora high in the sky: 66° at Kp 0, about 2° further towards the
  equator for each point of Kp, down to 48° at Kp 9
  (<https://www.swpc.noaa.gov/content/tips-viewing-aurora>).
- **View line**, aurora just showing above the horizon: up to Kp 7, 2° beyond
  the edge. From there on, NOAA's G scale says that the aurora "has been seen as
  low as" ~45° at G4 (Kp 8) and ~40° at G5 (Kp 9)
  (<https://www.swpc.noaa.gov/noaa-scales-explanation>).

These rules give, for example, Kp 3–4 for Oslo, 5–6 for Edinburgh, 7–8
for London and 8–9− for Paris.

### Beyond Kp 9: Dst

Kp stops at 9, so a storm with Dst −220 and another with −589 count the
same, even though the second brings the aurora 10° further south. For places that
need more than a Kp 9− provides (Spain, Italy, the southern US), the
criterion becomes **Kp ≥ 9− and also a sufficiently negative Dst**.

The edge of the oval as a function of Dst comes from **Yokoyama et al. 1998** (*Ann. Geophys.*
16, 566; <https://angeo.copernicus.org/articles/16/566/1998/>). It is a fit
to the boundary of diffuse precipitation measured by DMSP in 423 storms, in
corrected geomagnetic latitude. Combining its equations:

```
−Dst ≈ 2200 · cos⁶Λ − 11.75      →      Λ = arccos(((11.75 − Dst) / 2200)^(1/6))
```

This gives 52.5° at −100 nT, 43.8° at −300 and 36.1° at −600. Only three of
Yokoyama's storms go below −300, so at the extreme it is an extrapolation.

The red aurora of great storms is at an altitude of 300–500 km and can be seen
from much further south than its edge. The margin between edge and view line,
**9°**, has been calibrated with the documented sightings in Spain:

| Storm | Dst | Edge (Yokoyama) | View line (−9°) | Where it was seen in Spain |
|---|---|---|---|---|
| 19–20 Jan 2026 | −236 | 46.0° | 37.0° | "also in Spain" ([spaceweather.com](https://spaceweather.com/archive.php?view=1&day=20&month=01&year=2026)); the north of the peninsula is at ~37.3° (Bilbao) |
| 10–11 Oct 2024 | −333 | 42.8° | 33.8° | Aragonese Pyrenees, 36.4° ([Wikimedia Commons](https://commons.wikimedia.org/wiki/File:Circumpolar_con_Aurora_(54075379915).jpg)); Gran Canaria |
| 10–11 May 2024 | −406 | 40.7° | 31.7° | the whole peninsula and Gran Canaria ([Canarian Weekly](https://canarianweekly.com/posts/Canary-Islands-witness-the-spectacle-of-the-Northern-Lights)) |

It is a **conservative** calibration: the aurora was photographed in Gran Canaria in
2024 and the criterion does not reach that far south. Those sightings are red glows
on the horizon, captured with a camera. With this calibration, Barcelona (34.9°) needs Dst
≤ −300, Madrid (33.4°) ≤ −350 and Bilbao (37.3°) ≤ −230. As Dst only exists
from 1957, the page's counts for those places start there, and it says so.

---

## Documented storms (notes to the table)

| Episode | Where it was seen | Source |
|---|---|---|
| 25–26 Jan 1938 | All over Spain (Civil War), Sicily, Gibraltar, Portugal | arXiv 2010.15762; [El País](https://elpais.com/elpais/2019/08/07/ciencia/1565199642_773311.html) |
| 13–14 Mar 1989 | Texas and Florida | [Wikipedia](https://en.wikipedia.org/wiki/March_1989_geomagnetic_storm) |
| 29–31 Oct 2003 | Texas and Mediterranean countries | [Wikipedia](https://en.wikipedia.org/wiki/2003_Halloween_solar_storms) |
| 10–11 May 2024 | Iberian Peninsula, Gran Canaria; Yucatán, Jamaica | arXiv 2407.07665; Canarian Weekly |
| 10–11 Oct 2024 | Gran Canaria, Aragonese Pyrenees; Puerto Rico | [spaceweather.com](https://spaceweather.com/archive.php?view=1&day=11&month=10&year=2024) |
| 11–13 Nov 2025 | Central Mexico | [spaceweather.com](https://spaceweather.com/archive.php?view=1&day=12&month=11&year=2025) |
| 19–21 Jan 2026 | Also in Spain; Alabama, Arizona, California | [spaceweather.com](https://spaceweather.com/archive.php?view=1&day=20&month=01&year=2026) |

Before 1932 (no Kp, cited on the page): Carrington, 1–2 Sep 1859 (Dst ≈
−949 ± 31, Hayakawa et al. 2022; visible down to 17° magnetic latitude, with
accounts from Spain, Farrona et al. 2011); 4 Feb 1872 (≤ −834); 25 Sep 1909
(−595, doi:10.1029/2018SW002079); 13–16 May 1921 (−907 ± 132, Samoa;
doi:10.1029/2019SW002250). Summary in arXiv 2501.00176.

---

## What the page calculates on top

- **Night with possible aurora**: at least one 3 h interval with the Sun more than 12° below the
  horizon (in 2 of 3 samples from the interval) and Kp ≥ threshold, plus Dst if the place
  needs it. The night runs from local noon to local noon.
- **Future probability for a month**: fraction of analogous past months
  (same phase of the cycle ±1 year, same month ±1) that would have had at least one
  such night. The hours of darkness of the future month are applied, not those of the analogue
  (in Tromsø, April and May are nothing alike). It is then corrected for the strength
  of the cycle. The page says how many different cycles the analogues come from,
  because months within the same cycle are not independent.
- **27-day recurrence**: P(good night 26–28 days after another) compared with
  the local baseline, which is the lags of 10–17 and 37–44 days, with the same phase and
  season but without the solar rotation. With low thresholds or few cases it is measured
  with Kp ≥ 6.
- **Hale cycle** (which equinox dominates depending on solar polarity): Mursula et
  al. 2011 (doi:10.1029/2011GL046751) find maxima in March with qA > 0 and in
  September with qA < 0. Since 2023–24 we have been in qA < 0 (WSO poles,
  <http://wso.stanford.edu/Polar.html>). In the data since 1932 the alternation does not
  repeat regularly, and Svalgaard 2011 disputes that it is systematic. **It is not
  used**: the page shows the numbers and treats both equinoxes the same.
- **27-day forecast**: `https://services.swpc.noaa.gov/text/27-day-outlook.txt`,
  requested from the browser (NOAA responds with `Access-Control-Allow-Origin: *`).

Background physics: Russell & McPherron 1973 (doi:10.1029/JA078i001p00092) for the
equinoxes; Watari 2024 (doi:10.1186/s40623-024-02087-4) and Chapman et al. 2020
(doi:10.1029/2020GL087795) for intense storms being plentiful in the first
half of the cycle's decline and scarcely occurring near the minimum.

## Presentation centred on Abisko

The page fixes Abisko and Kp ≥ 7 as a **conservative reference for elevated
geomagnetic activity**, not as a requirement for seeing auroras or as a measure of
local brightness. NOAA explains that good auroras can be seen beneath the oval with
a low Kp: <https://www.spaceweather.gov/content/tips-viewing-aurora>.

The travel recommendation gives **approximate months and year** in the next
cycle. Pairs of consecutive whole months in the cycle 26 scenario are compared
within the indicative 2035–2036 horizon. Each month needs at least
10 analogues from 3 cycles. The pair with the highest average of the two monthly
estimates is highlighted; these already combine historical activity and darkness in Abisko. It is a
criterion for comparison, **not a probability of a trip's success**. Months
already under way are omitted, because the model estimates whole months. Without a large enough
sample, only the horizon in years is kept, without inventing months. No
travel recommendations are presented for the current cycle.

The calendar uses levels relative to the best future month of the full horizon,
including the cycle 26 assumptions. The scale stays the same when the scenario is hidden:
no coincidences, <30%, 30–60%, 60–80% and ≥80% of its signal. The absolute
percentages and the sample remain available in the detail table. It does not include
cloud or local intensity and is not calibrated as a visibility forecast.
Analogues from the same cycle are not independent observations.

Cycle 26 appears by default, alongside its uncertainty warning, and can be hidden.
The range shows sensitivity
to the assumptions, not a confidence interval. NOAA confirms that it does not yet
forecast it and places its possible start between 2029 and 2032:
<https://www.spaceweather.gov/products/solar-cycle-progression> (accessed
on 1 October 2026). The model's minimum in 2030-12 is not an official date.

The header highlights a monthly window in the **next period around solar maximum**.
The reference "around 2035–2036" takes the year of the recorded
maximum (2024), adds 11 and shows that year and the next. It is broad
guidance based on the typical duration, not an official forecast or a confidence
interval: the cycle may come several years earlier or later. NOAA explains
this approximate periodicity at
<https://www.spaceweather.gov/phenomena/sunspotssolar-cycle>.

The sunspot maximum does not necessarily coincide with the peak in geomagnetic
storms, much less with that of auroras visible from Abisko. The decline
of cycle 25 may still bring intense episodes, and cycle 26 will not
necessarily be stronger. The monthly calendar retains the analogue-based calculations:
its values are not shifted or forced to produce a peak in 2035.

### Photograph

`pages/data/abisko-aurora.jpg`: **Northern Lights in Abisko**, Lawrence Hislop /
GRID-Arendal, published by US Embassy Sweden. Wikimedia Commons verifies the
**CC BY 2.0** licence. The page credits author, publication, source, licence
and adapted framing. Local copy of the original JPEG (1920 × 1116):

- File and licence: <https://commons.wikimedia.org/wiki/File:Northern_Lights_in_Abisko_(10739428626).jpg>
- Original: <https://upload.wikimedia.org/wikipedia/commons/9/94/Northern_Lights_in_Abisko_%2810739428626%29.jpg>
- Licence: <https://creativecommons.org/licenses/by/2.0/>
