# Game design

## Vision
A short, beautiful, free-roam driving experience: a fast supercar on the Hatirjheel loop at night in Dhaka. The feeling matters more than the size: warm sodium and cool LED lamps reflecting on the lake and on wet asphalt, humid haze, a dense lit apartment skyline, hanging wires, Bangla shop signs, rickshaws and CNGs. Hobby project first, portfolio piece second, possible commercial later.

## Visual target (use this for all visual decisions)
Time is fixed: late dusk to night. Horizon glow warm orange fading to deep blue. Soft fog that turns distant buildings into silhouettes with lit windows. Wet road that mirrors lamps as long streaks. Lake near-black with sparkling lamp reflections. Bloom only on emissive lights. Slight vignette. Slightly desaturated concrete, saturated signs and tail lights. No harsh blown-out highlights.

## Controls
Keyboard: W/Up throttle, S/Down brake and reverse, A/D or Left/Right steer, Space handbrake, R reset car upright at the nearest road point, C cycle camera (chase, hood, far chase), Esc pause, F1 debug free camera (debug mode only). Gamepad: right trigger throttle, left trigger brake, left stick steer, A handbrake, Y reset.

## Handling targets (arcade, fun first)
0 to 100 km/h in about 3.5 s. Top speed about 280 km/h (soft limit by drag). Stable at speed with speed-sensitive steering. Handbrake starts a controllable drift. The car self-rights when flipped for more than 2 s. Collisions feel solid, not bouncy.

## Camera
Spring chase camera that follows the velocity direction, FOV 60 at rest to 80 at top speed, light shake with speed and impacts. Look-ahead target. Never goes below ground.

## HUD
Digital speed in km/h, D/R/N indicator, RPM bar, minimap (loop, lake, car arrow), lap timer and best lap, small FPS readout only in debug mode. Bangla and English text. Font: Noto Sans Bengali.

## Dhaka feel checklist
Hanging wire bundles, stained concrete, rooftop water tanks and AC units, shop band at street level with Bangla signboards (fictional shop names only, for example "নিউ মদিনা স্টোর", "ঢাকা ফার্মেসী", "সোনালী ইলেকট্রনিক্স"), green CNG auto-rickshaws, colorful rickshaws, buses, tropical trees, humid haze, distant horns and city ambience.

## Scope
First playable: the loop road, the lake, the edges, fixed night time. Later phases add buildings, traffic, audio, landmarks. No missions, no damage model, no day-night cycle in v1.0.
