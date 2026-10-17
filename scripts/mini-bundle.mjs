import { build, transform } from "esbuild";

// esbuild splits ESM only. Keep its static chunk graph, then translate each
// output module (without rebundling) to WeChat's synchronous CommonJS loader.
export async function bundleMiniProgram({ entryPoints, outbase, outdir, define }) {
  const result = await build({
    entryPoints, outbase, outdir, define,
    bundle: true,
    splitting: true,
    format: "esm",
    chunkNames: "shared/[name]-[hash]",
    platform: "browser",
    target: "es2018",
    charset: "utf8", minify: true,
    write: false,
    metafile: true,
    logLevel: "silent",
  });
  for (const output of Object.values(result.metafile.outputs)) {
    if (output.imports.some(i => i.external || i.kind === "dynamic-import"))
      throw Error("Mini-program bundle must use packaged, synchronous imports");
  }
  const files = await Promise.all(result.outputFiles.map(async file => {
    const converted = await transform(file.text, {
      format: "cjs", target: "es2018", charset: "utf8", minify: true,
      sourcefile: file.path,
    });
    return { path: file.path, contents: converted.code };
  }));
  return { files, metafile: result.metafile };
}
