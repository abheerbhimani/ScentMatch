// Renders every shipped still into frontend/scripts/stills/out/ (git-ignored), from the repository root:
//   playwright-cli run-code --filename=frontend/scripts/stills/shoot.js
// Each entry: [scene, shot, width, height, supersampling, file]. encode.py then writes the shipped AVIF and JPEG.
async (page) => {
  const OUT = 'frontend/scripts/stills/out'
  const SHOTS = []
  for (const set of ['men', 'women', 'everything']) {
    for (const light of ['rest', 'lit']) {
      SHOTS.push(['collection', `${set}-p-${light}`, 800, 1333, 2, `collection-plate-${set}-${light}.png`])
      SHOTS.push(['collection', `${set}-b-${light}`, 900, 480, 2, `collection-band-${set}-${light}.png`])
    }
  }
  for (const s of ['rest', 'a', 'b', 'c', 'd']) {
    SHOTS.push(['room', `p-${s}`, 960, 1200, 2, `q07-p-${s}.png`], ['room', `m-${s}`, 900, 675, 2, `q07-m-${s}.png`])
    SHOTS.push(['reach', `w-${s}`, 1600, 690, 2, `q09-w-${s}.png`], ['reach', `m-${s}`, 900, 675, 2, `q09-m-${s}.png`])
  }
  for (const k of 'abcd') for (const light of ['rest', 'lit']) SHOTS.push(['line', `${k}-${light}`, 640, 640, 2, `q12-${k}-${light}.png`])
  const done = []
  for (const [scene, shot, w, h, ss, file] of SHOTS) {
    if (!page.url().includes(`scene=${scene}`)) {
      await page.goto(`http://localhost:5173/scripts/stills/?scene=${scene}`)
      await page.waitForFunction((s) => document.title === `ready:${s}`, scene, { timeout: 180000 })
    }
    const url = await page.evaluate(([n, a, b, c]) => window.studio.shoot(n, a, b, c), [shot, w, h, ss])
    const [dl] = await Promise.all([page.waitForEvent('download'), page.evaluate(([u, f]) => window.studio.save(u, f), [url, file])])
    await dl.saveAs(`${OUT}/${file}`)
    done.push(file)
  }
  return done
}
