// Separate, sequential process per SDK keeps the documentation gate's memory bounded.
import path from "node:path";
import ts from "typescript";

const packageRoot = path.resolve(process.argv[2]);
const configPath = path.join(packageRoot, "tsconfig.build.json");
const config = ts.readConfigFile(configPath, ts.sys.readFile);
if (config.error) throw new Error(ts.flattenDiagnosticMessageText(config.error.messageText, "\n"));
const parsed = ts.parseJsonConfigFileContent(config.config, ts.sys, packageRoot);
const program = ts.createProgram(parsed.fileNames, {
  ...parsed.options, noEmit: false, emitDeclarationOnly: true,
  declaration: true, declarationMap: false, sourceMap: false,
});
const declarations = {};
const emitted = program.emit(undefined, (filename, content) => {
  if (filename.endsWith(".d.ts")) {
    declarations[path.relative(path.join(packageRoot, "dist"), filename).replaceAll(path.sep, "/")] = content;
  }
}, undefined, true);
const errors = [...ts.getPreEmitDiagnostics(program), ...emitted.diagnostics]
  .filter((item) => item.category === ts.DiagnosticCategory.Error);
if (errors.length) {
  process.stderr.write(ts.formatDiagnosticsWithColorAndContext(errors, {
    getCanonicalFileName: (name) => name,
    getCurrentDirectory: () => process.cwd(), getNewLine: () => "\n",
  }));
  process.exit(1);
}
process.stdout.write(JSON.stringify(declarations));
