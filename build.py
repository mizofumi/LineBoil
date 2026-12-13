from pathlib import Path
from base64 import b64encode
import re

def data(path, mime):
    return 'data:image/' + mime + ';base64,' + b64encode(Path(path).read_bytes()).decode()

html = Path('index.html').read_text().replace('./favicon.svg', data('favicon.svg','svg+xml'))
html = html.replace('<link rel="stylesheet" href="./styles.css" />','<style>'+Path('styles.css').read_text()+'</style>')
def inline(match):
    names, path = match.groups()
    code = re.sub('^export ', '', (Path('js')/path).read_text(), flags=re.M)
    return f'const {names} = (()=>{{\n{code}\nreturn {names};\n}})();'
app = re.sub(r"import (\{[^}]+\}) from '([^']+)';", inline, Path('js/app.js').read_text())
for sample in Path('samples').glob('*.*'):
    app = app.replace('./'+str(sample), data(sample,'jpeg' if sample.suffix=='.jpg' else 'png'))
Path('LINEBOIL.html').write_text(html.replace('<script type="module" src="./js/app.js"></script>', '<script type="module">\n'+app+'\n</script>'))
