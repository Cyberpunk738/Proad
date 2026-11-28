# Proad

**An AI agent that designs, routes, and verifies PCBs.**

Describe the board you need in plain English. Proad turns a supported brief into a routed PCB design with the actual verification reports.

## Run locally

Use Linux or WSL with Python 3.10+ and KiCad 9. Tested on Debian 13 with KiCad 9.0.2. On that distribution:

```sh
sudo apt install python3 kicad kicad-symbols kicad-footprints kicad-templates
/usr/bin/python3 -c 'import pcbnew; print(pcbnew.GetBuildVersion())'
kicad-cli version
```

Extract the archive, open the proad directory, and choose a workspace or CLI run:

```sh
python3 proad.py serve
# Open http://127.0.0.1:8080 in a browser.

python3 proad.py run --example right --output runs/right
python3 proad.py run --example left --output runs/left
```

Use a new output directory for each CLI run. To submit your own brief, replace the example option with `--brief "…"`. The sample output is in `example-output/`. To run the tests:

```sh
python3 -m unittest discover -s tests -v
```

The CLI uses `/usr/bin/python3` for KiCad's PCB bindings by default. Set `PROAD_CAD_PYTHON`, `PROAD_KICAD_CLI`, or `PROAD_KICAD_LIBRARY` when using a different compatible installation.

### Optional local model

Set up [Ollama](https://ollama.com/) on the same machine and install a model of your choice. Keep its default listener on loopback, then run:

```sh
python3 proad.py --model YOUR_LOCAL_MODEL serve
```

When KiCad reports a supported footprint conflict, the model can choose from bounded resistor moves derived from the reported positions. Proad validates the choice and uses its built-in repair rule if the model is unavailable. Brief validation, routing, and acceptance checks are deterministic. The default mode runs without model credentials or an internet connection once KiCad is installed.

## Supported designs

The prototype supports a family of DS1621 temperature sensor boards: 3.3 V, two copper layers, a four-pin I²C header on either the left or right edge, and two 2.7 mm mounting holes on either diagonal. Supported outline widths are 28–30 mm and heights are 23–25 mm. The stock example brief shows the supported wording. More general PCB circuits need their own validated part catalogs and circuit generation.

Proad generates the schematic and placements from its circuit description, runs a two-layer grid search for the copper paths, and asks KiCad for electrical, layout, and schematic-to-board checks. It separately checks the measured board geometry and compares exported schematic connectivity with the expected sensor circuit. Proad runs at most four attempts, including one targeted repair. For supported layout findings it moves the affected resistor away from the reported obstruction without moving the connector or mounting holes. Other routing failures can use alternate placement profiles. The workspace compares the rejected layout with the verified layout when a targeted repair succeeds. Verified results include the editable KiCad project, bill of materials, Gerbers, drill file, and a board preview. The audit trace records which attempt passed and which checks failed earlier. Stop cancels the active process group. Failed and stopped runs retain their logs without publishing a fabrication package.

The reports cover design checks. The board has not been fabricated or electrically tested. See the [manufacturer's DS1621 datasheet](https://www.analog.com/media/en/technical-documentation/data-sheets/DS1621.pdf) for pin descriptions and operating limits.

## Test status

- Real KiCad runs covered two complete example briefs and 16 combinations of minimum and maximum dimensions, connector side, and mounting pattern.
- The supplied right-edge example rejected an overlapping component courtyard, moved R1 away from H1 using the actual KiCad report, rerouted, then passed with zero electrical violations, zero layout violations, zero unconnected items, and zero schematic parity issues.
- Automated tests cover successful exports, altered briefs, invalid inputs, incomplete reports, timeout, cancellation and the local HTTP workflow. JavaScript passed syntax checking. The optional model selection was exercised with a test double. A live model and visual browser execution still need verification.
- This is a standalone build created before the hackathon coding window. The official Trap Pack was unavailable. Fresh OS dependency installation time was not measured.

Proad source is MIT licensed. KiCad libraries are host dependencies, and the sample contains the symbols and footprints embedded by the tools. See [KiCad library licensing](https://www.kicad.org/libraries/license/).

## Browser demo on Render

Deploy this directory as a Render Docker Web Service on the Free compute plan.
Set the service root to this directory and use the included Dockerfile and its
default command. Render supplies the external URL and port. Configure
`PROAD_DEMO_PASSWORD` as a runtime environment variable with a password of at
least 16 characters. Open the generated HTTPS URL and sign in with username
`proad` and that password. The health check path is `/health`.

The demo allows one board generation at a time, a minimum 10-second interval
between starts, and up to 40 runs per process. Download your board ZIP and
trace before the free instance sleeps or restarts. The demo uses the built-in
repair logic and does not require a model API key.
