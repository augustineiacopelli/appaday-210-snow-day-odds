# Snow Day Odds | AppADay 210

Snow Day Odds estimates how likely Wichita USD 259 is to close for snow or cold on the next school morning. Enter a US ZIP code and the app finds the school morning (today before 7 AM, otherwise tomorrow, rolling Saturday and Sunday forward to Monday), reads the National Weather Service forecast for that point, and scores it with a logistic regression fitted on 246 labeled school days with 14 weather closures.

The result card shows the closure odds and a verdict (School On below 30 percent, Toss Up from 30 to 70 percent, Closed at 70 percent and above). Factor bars show how each part of the forecast moved the odds. An hour-by-hour timeline marks the 5 AM decision time and the 5 to 8 AM bus window. A Past Storms tab scores a sample of training days so you can see how the model fits them.

## Running it

Open index.html in a browser, or serve the folder with any static file server. Nothing needs a build step. The only outside calls are to api.weather.gov (forecast and alerts) and api.zippopotam.us (ZIP lookup). The page works on a 375px phone and widens to a two-column layout at 900px.

To run the offline tests, use `node test.js`. The tests run the scoring, date, unit conversion, and guardrail logic against the manifest's numbers and a hand-built forecast fixture, and they check the page for ASCII and head tag rules. They need no network.

## Settings

The gear icon opens the settings. Toughness runs from Closes easily (-2) to Rarely closes (+2) in 0.25 steps. Moving it toward Rarely closes lowers every closure score, and moving it toward Closes easily raises them. The setting is saved on this device. The two snow fields let you add snow already on the ground and snow that fell before the forecast grid starts. Those two values are not saved, and changing them rescores the card without a new download.

The saved ZIP reloads when you open the page. Results are cached in memory for 30 minutes per ZIP.

## Honest limits

The model was trained on one school district and one airport observation site, KICT Eisenhower in Wichita. It was trained on observed weather but scores forecasts, and forecasts miss. Only 14 closures support the whole model, so the depth and daytime snow terms are weaker than the wind chill and morning snow terms.

There were no warm, heavy snow events in the training data. Six inches at a wind chill of 28 F scores only about 9 percent, which is almost certainly too low. The app flags that case with a banner rather than correcting the number. Freezing rain is not counted in the score, and the app says so when ice is forecast.

This is an estimate for planning, not an official source. Local officials make the call.

## Data credits

Forecasts and alerts come from the National Weather Service (api.weather.gov). ZIP codes come from Zippopotam.us. Training used daily records from ACIS and hourly ASOS observations from the Iowa Environmental Mesonet. See model/README.md for the model itself.
