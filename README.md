# Personal T3 Code nightlies

This branch only holds `.github/workflows/fork-nightly.yml`. Every hour it rebuilds the newest upstream pingdotgg/t3code nightly with the commits from `feat/usage-currency` on top, and publishes a Linux AppImage release here. Apps built from it auto-update from this fork.

The app source is on `main` / `feat/usage-currency`.
