# يدمج المشروع في ملف واحد dist/index.html (يسهل رفعه من الهاتف)
import base64, pathlib, re
root = pathlib.Path(__file__).parent
read = lambda p: (root / p).read_text(encoding='utf-8')
html, js, external = read('index.html'), [], []
for name in ['icons', 'data', 'firebase', 'manage', 'spend', 'payroll', 'admin', 'treasury', 'pages', 'app']:
    code = read(f'js/{name}.js')
    external += re.findall(r"^import [^;]*?'https://[^']+';", code, re.M)
    code = re.sub(r"^import [^;]*?';\n", '', code, flags=re.M)
    if name == 'firebase':
        names = re.findall(r'^export (?:async )?(?:const|function) (\w+)', code, re.M)
        code = 'const fb = (() => {\n%s\nreturn { %s };\n})();' % (re.sub(r'^export ', '', code, flags=re.M), ', '.join(names))
    js.append(re.sub(r'^export ', '', code, flags=re.M))
html = html.replace('<link rel="stylesheet" href="css/styles.css">', f'<style>\n{read("css/styles.css")}</style>')
html = html.replace('<script type="module" src="js/app.js"></script>',
                    '<script type="module">\n' + '\n'.join(external + js) + '\n</script>')
for logo in ['logo-white.png', 'logo.png']:
    uri = 'data:image/png;base64,' + base64.b64encode((root / 'assets' / logo).read_bytes()).decode()
    html = html.replace(f'assets/{logo}', uri)
(root / 'dist').mkdir(exist_ok=True)
(root / 'dist/index.html').write_text(html, encoding='utf-8')
for icon in ['icon.png', 'apple-touch-icon.png']:
    (root / 'dist' / icon).write_bytes((root / icon).read_bytes())
