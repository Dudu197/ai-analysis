# Model Atlas

An interactive explorer for the models in `data.json`. The page is `index.html`, with its styles in `styles.css` and behavior in `app.js`. From this directory, start a local web server:

```sh
python -m http.server 8000
```

Open <http://localhost:8000/>. A server is needed because browsers generally block fetching local files when opening HTML directly. Plotly and the fonts are loaded from external CDNs and require an internet connection.

Search narrows only the provider and model lists without changing the selected models or the chart and table. Provider checkboxes select or deselect all models from that provider. Inclusive intelligence and output-price ranges filter selected models in the chart and table; an active range excludes models missing that value. Chart labels can be switched on or off. The table's intelligence-to-cost and intelligence-to-output-price ratios are unavailable when either value is missing or the denominator is zero or negative; output price is per million tokens.

Models sharing a provider and a base name before a trailing parenthetical variant are grouped in the model selector. The group button selects or deselects all reasoning/variant options, while each individual option retains its own checkbox. Search for either the base model or one of its variants to find the group.

Models without both an intelligence score and a positive cost per task remain in the table but cannot be plotted on the logarithmic chart. The shaded quadrant uses the median cost and intelligence of the currently plotted models; the Pareto frontier is calculated from that same selection.

Data source: [Artificial Analysis](https://artificialanalysis.ai/).
