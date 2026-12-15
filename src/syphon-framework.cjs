const { readlinkSync, symlinkSync } = require('node:fs')
const path = require('node:path')

function restoreSyphonFrameworkLinks(framework) {
  // npm drops links from package archives. Syphon uses this layout to find its Metal library.
  const links = [
    ['Versions/Current', 'A'],
    ...['Headers', 'Modules', 'Resources', 'Syphon'].map(name => [name, 'Versions/Current/' + name])
  ]
  for (const [name, target] of links) {
    const linkPath = path.join(framework, name)
    try {
      symlinkSync(target, linkPath)
    } catch (error) {
      if (error.code !== 'EEXIST' || readlinkSync(linkPath) !== target) throw error
    }
  }
}

module.exports = { restoreSyphonFrameworkLinks }
