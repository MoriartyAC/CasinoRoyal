// Build the standalone local app without any server or external resources.
const fs = require('node:fs');
const path = require('node:path');
const read = file => fs.readFileSync(path.join(__dirname, file),'utf8');
const html = read('index.html')
  .replace('<link rel="stylesheet" href="style.css">', () => '<style>\n'+read('style.css')+'\n</style>')
  .replace(/<script src="([a-z]+\.js)"><\/script>/g, (_, file) => '<script>\n'+read(file)+'\n</script>');
fs.writeFileSync(path.join(__dirname, '..', 'CasinoRoyal.html'),html);
