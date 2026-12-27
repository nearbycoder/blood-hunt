# Blood XR

The engine subset in `engine/` and browser modules in [docs/host](../../docs/host)
are from [Blood XR at 5dfcc10](https://github.com/nearbycoder/blood-xr/tree/5dfcc100f41668ed5d7a519832dc43625283fdbc),
under its [MIT license](LICENSE). Upstream demo content and tests are omitted.
`World.write_stream` also carries the change from
[e7ff65e](https://github.com/nearbycoder/blood-xr/commit/e7ff65e113f9fdc4af2475fa6c96d99f93e27d00)
that Blood 0.0.24 needs.
The game uses the standalone Blood XR experience interface. Its host connects
the WebGL renderer, headset session, input and adaptive quality modules.
## Integration

The game contains the engine's ABI, input, geometry, world, UI and interaction packages. It uses the upstream host's core, WebGL 2 and WebXR modules. `docs/host/gl/shaders.js` adds a dispatch to [hunt.js](../../docs/host/gl/hunt.js) for game materials 96–99. These materials implement cel shading, the painted skydome, rippling water and outline drawing. The B612 text atlas and its font license are in [docs/assets/font](../../docs/assets/font).

To update, copy those packages and browser modules together from the same engine commit. Keep the custom shader dispatch and game shader, update the pin above, rebuild, and run both test suites. The game ABI exports are in [game/exports.blood](../../game/exports.blood) and [game/bridge.blood](../../game/bridge.blood).
