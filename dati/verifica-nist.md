# Verifica delle tabelle contro NIST WebBook

Generato da `tools/verifica_nist.py` il 2026-12-06. Tabelle: CoolProp 8.1.0 (git 4e19537788).

**Che cosa si confronta.** NIST WebBook (gratuito) pubblica le proprietà dei fluidi calcolate con le
equazioni di riferimento. Per ogni riga NIST prendiamo la temperatura e la pressione stampate e
controlliamo che la **nostra tabella interpolata** (la stessa interpolazione lineare usata dal sito)
dia la stessa pressione a quella temperatura, e la stessa temperatura a quella pressione.

**Tolleranze** (CLAUDE.md): 0,1 K sulla temperatura, 0,5 % sulla pressione.
I numeri nella tabella usano il punto decimale, come NIST.
Pressioni in bar assoluti.

**Nota.** NIST ignora l'intervallo di temperature richiesto e restituisce tutta la curva: per questo
le temperature non sono tonde, sono le righe NIST più vicine ai punti che ci interessano.

| Fluido (link NIST) | T NIST (°C) | p NIST (bar) | p tabella (bar) | Scarto p | T tabella (°C) | Scarto T | Entro tolleranza |
|---|---|---|---|---|---|---|---|
| [R-600a](https://webbook.nist.gov/cgi/fluid.cgi?Action=Data&Wide=on&ID=C75285&Type=SatT&Digits=6&RefState=DEF&TUnit=C&PUnit=bar&DUnit=kg%2Fm3&HUnit=kJ%2Fkg&WUnit=m%2Fs&VisUnit=uPa*s&STUnit=N%2Fm) | -26.5932 | 0.54435 | 0.544454 | +0.0192 % | -26.5975 | -0.00427 K | sì |
| [R-600a](https://webbook.nist.gov/cgi/fluid.cgi?Action=Data&Wide=on&ID=C75285&Type=SatT&Digits=6&RefState=DEF&TUnit=C&PUnit=bar&DUnit=kg%2Fm3&HUnit=kJ%2Fkg&WUnit=m%2Fs&VisUnit=uPa*s&STUnit=N%2Fm) | 0.0541 | 1.57257 | 1.57261 | +0.0024 % | 0.0534 | -0.00068 K | sì |
| [R-600a](https://webbook.nist.gov/cgi/fluid.cgi?Action=Data&Wide=on&ID=C75285&Type=SatT&Digits=6&RefState=DEF&TUnit=C&PUnit=bar&DUnit=kg%2Fm3&HUnit=kJ%2Fkg&WUnit=m%2Fs&VisUnit=uPa*s&STUnit=N%2Fm) | 40.0749 | 5.32253 | 5.32263 | +0.0019 % | 40.0742 | -0.00073 K | sì |
| [R-32](https://webbook.nist.gov/cgi/fluid.cgi?Action=Data&Wide=on&ID=C75105&Type=SatT&Digits=6&RefState=DEF&TUnit=C&PUnit=bar&DUnit=kg%2Fm3&HUnit=kJ%2Fkg&WUnit=m%2Fs&VisUnit=uPa*s&STUnit=N%2Fm) | -2.8227 | 7.42065 | 7.4211 | +0.0061 % | -2.8246 | -0.00185 K | sì |
| [R-32](https://webbook.nist.gov/cgi/fluid.cgi?Action=Data&Wide=on&ID=C75105&Type=SatT&Digits=6&RefState=DEF&TUnit=C&PUnit=bar&DUnit=kg%2Fm3&HUnit=kJ%2Fkg&WUnit=m%2Fs&VisUnit=uPa*s&STUnit=N%2Fm) | 10.0411 | 11.0826 | 11.0827 | +0.0011 % | 10.0407 | -0.00036 K | sì |
| [R-32](https://webbook.nist.gov/cgi/fluid.cgi?Action=Data&Wide=on&ID=C75105&Type=SatT&Digits=6&RefState=DEF&TUnit=C&PUnit=bar&DUnit=kg%2Fm3&HUnit=kJ%2Fkg&WUnit=m%2Fs&VisUnit=uPa*s&STUnit=N%2Fm) | 44.9982 | 27.9466 | 27.9466 | +0.0001 % | 44.9982 | -0.00004 K | sì |
| [acqua](https://webbook.nist.gov/cgi/fluid.cgi?Action=Data&Wide=on&ID=C7732185&Type=SatT&Digits=6&RefState=DEF&TUnit=C&PUnit=bar&DUnit=kg%2Fm3&HUnit=kJ%2Fkg&WUnit=m%2Fs&VisUnit=uPa*s&STUnit=N%2Fm) | 74.2402 | 0.373848 | 0.3739 | +0.0138 % | 74.2370 | -0.00325 K | sì |
| [acqua](https://webbook.nist.gov/cgi/fluid.cgi?Action=Data&Wide=on&ID=C7732185&Type=SatT&Digits=6&RefState=DEF&TUnit=C&PUnit=bar&DUnit=kg%2Fm3&HUnit=kJ%2Fkg&WUnit=m%2Fs&VisUnit=uPa*s&STUnit=N%2Fm) | 102.5310 | 1.10929 | 1.10942 | +0.0115 % | 102.5277 | -0.00328 K | sì |

**Esito: tutti i punti sono entro tolleranza.**
