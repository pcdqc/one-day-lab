import { readFileSync } from 'node:fs';
import ts from 'typescript';
import { build, transform } from 'esbuild';
import path from 'node:path';

const scannedSources = new Map();
function assertStaticSource(file) {
  if (!/\.[cm]?[jt]sx?$/.test(file)) return;
  const source=readFileSync(file,'utf8');
  if(scannedSources.get(file)===source)return;
  const tree=ts.createSourceFile(file,source,ts.ScriptTarget.Latest,true);
  function visit(node){
    if(ts.isCallExpression(node)&&node.expression.kind===ts.SyntaxKind.ImportKeyword)throw Error('Dynamic import is not allowed; bundle must use packaged, synchronous imports');
    if(ts.isIdentifier(node)&&node.text==='require'){
      const parent=node.parent;
      if(!ts.isCallExpression(parent)||parent.expression!==node||parent.arguments.length!==1||!ts.isStringLiteral(parent.arguments[0]))throw Error('Non-static require/alias is not allowed; bundle must use packaged, synchronous imports');
    }
    ts.forEachChild(node,visit);
  }
  visit(tree);scannedSources.set(file,source);
}

// A normal subpackage can reference exactly one generated main facade. All
// other imports remain packaged synchronously in their own dependency graph.
export async function bundleMiniProgram({ entryPoints, outbase, outdir, define, bridge }) {
  const plugins = bridge ? [{ name: 'main-family-facade', setup(b) {
    b.onResolve({ filter: /family-runtime\.(?:ts|js)$/ }, args => {
      const candidate = path.resolve(path.dirname(args.importer), args.path).replace(/\.js$/, '.ts');
      if (candidate !== path.resolve(bridge.source)) return;
      if (!bridge.mainOutputs.has(path.resolve(bridge.target))) throw Error('Main facade was not generated');
      return { path: path.resolve(bridge.target), namespace: 'file', external: true };
    });
  } }] : [];
  const result = await build({ entryPoints, outbase, outdir, define, plugins,
    bundle: true, splitting: true, format: 'esm', chunkNames: 'shared/[name]-[hash]',
    platform: 'browser', target: 'es2018', charset: 'utf8', minify: true,
    write: false, metafile: true, logLevel: 'silent',
  });
  for (const input of Object.keys(result.metafile.inputs)) assertStaticSource(path.resolve(input));
  if (bridge) for (const input of Object.keys(result.metafile.inputs)) {
    if (path.resolve(input).startsWith(path.resolve(bridge.mainLib) + path.sep)) throw Error('Subpackage must not duplicate main runtime');
  }
  for (const [name, output] of Object.entries(result.metafile.outputs)) {
    for (const i of output.imports) {
      if (i.kind === 'dynamic-import') throw Error('Mini-program bundle must use packaged, synchronous imports');
      if (i.external && (!bridge || !i.path.startsWith('.') || path.resolve(outdir, i.path) !== path.resolve(bridge.target) || !bridge.mainOutputs.has(path.resolve(bridge.target))))
        throw Error('Mini-program bundle must use packaged, synchronous imports');
      if (!i.external && (!Object.hasOwn(result.metafile.outputs, i.path) || !path.resolve(i.path).startsWith(path.resolve(outdir) + path.sep))) throw Error('Cross-package output dependency');
    }
  }
  const outputPaths = new Set(result.outputFiles.map(f => path.resolve(f.path)));
  const files = await Promise.all(result.outputFiles.map(async file => {
    const converted = await transform(file.text, { format: 'cjs', target: 'es2018', charset: 'utf8', minify: true, sourcefile: file.path });
    let contents = converted.code;
    const meta = result.metafile.outputs[path.relative(process.cwd(), file.path).split(path.sep).join('/')];
    for (const i of meta?.imports ?? []) if (i.external) {
      // esbuild external file paths are relative to outdir, not each nested
      // entry. Rebase only the approved static facade require per output.
      let rebased = path.relative(path.dirname(file.path), bridge.target).split(path.sep).join('/');
      if (!rebased.startsWith('.')) rebased = './' + rebased;
      const needle = 'require(' + JSON.stringify(i.path) + ')';
      if (!contents.includes(needle)) throw Error('Missing approved facade import');
      contents = contents.split(needle).join('require(' + JSON.stringify(rebased) + ')');
    }
    for (const match of contents.matchAll(/\brequire\(["']([^"']+)["']\)/g)) {
      const resolved = path.resolve(path.dirname(file.path), match[1]);
      if (!match[1].startsWith('.') || (!outputPaths.has(resolved) && (!bridge || resolved !== path.resolve(bridge.target)))) throw Error('Output require escapes packaged closure');
    }
    return { path: file.path, contents };
  }));
  return { files, metafile: result.metafile };
}
