// The homepage rig: every value the film is drawn from (DESIGN.md → Motion). It lives in a tiny module
// without three.js so the page can build its GSAP timeline at once, while three.js and the worlds load
// lazily; the world reads the same object every frame.
export function createRig() {
  return {
    // Framing: the camera orbits the subject (azimuth, elevation in radians); the subject's height fills
    // `fill` of the view and its centre sits at `nx`, `ny` in normalised screen coordinates.
    az: -0.38, el: 0.08, fill: 0.8, nx: 0.3, ny: -0.1, cy: 1.05, height: 2.25,
    rotY: -0.22,
    cap: 0, // 0 on the bottle, 1 lifted away and set down beside it
    sweep: 0, // the six family lights crossing behind the glass (0..1 travel), with
    strips: 0, // their intensity
    focus: 0, // depth of field on the macro beat
    spray: 0, // one press of the atomiser and its mist (0 before, 1 once the mist has gone; see three/mist.js)
    dive: 0, // 0 the studio, 0.5 inside the liquid, 1 surfaced in the first family
    lift: 0, // the liquid's glow
    // The families, written by the page: -1 is the studio; 0..5 the six worlds (fractions are transitions),
    // and `chapter` the linear progress through the current chapter (gentle drift while a world holds).
    family: -1,
    chapter: 0,
    // How much of the words currently cross the subject on a portrait screen (0..1): the light dims under them.
    read: 0,
  }
}
