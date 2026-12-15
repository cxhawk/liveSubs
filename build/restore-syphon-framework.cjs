const path = require('node:path')
const { restoreSyphonFrameworkLinks } = require('../src/syphon-framework.cjs')

module.exports = ({ appOutDir, packager, electronPlatformName }) => {
  if (electronPlatformName !== 'darwin') return

  const framework = path.join(
    appOutDir, packager.appInfo.productFilename + '.app',
    'Contents', 'Frameworks', 'Syphon.framework'
  )
  restoreSyphonFrameworkLinks(framework)
}
