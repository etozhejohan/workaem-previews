import {createHash} from 'node:crypto';
import {readFile,writeFile} from 'node:fs/promises';

// Rebuild the derived JS loader from the upstream 0.0.23 distribution.
// Usage: node rebuild-glue.mjs original/occt-import-js.js output/occt-import-js.js
const [sourcePath,outputPath] = process.argv.slice(2);
if (!sourcePath || !outputPath) throw Error('Provide the original JS file and the output path.');
const source = await readFile(sourcePath);
if(createHash('sha256').update(source).digest('hex')!=='3fb44ce11d00611f9b3f3c5775d520ebab48930c1f08279b7b1316f05f0d3379') {
  throw Error('Expected unmodified occt-import-js 0.0.23 from npm.');
}
let text = source.toString('utf8');
function replaceBetween(start,end,replacement){
  const first=text.indexOf(start),last=text.indexOf(end,first+start.length);
  if(first<0||last<0)throw Error('Missing expected upstream section.');
  text=text.slice(0,first)+replacement+text.slice(last);
}

// The upstream optimized implementation assembles JavaScript function bodies.
// Perform exactly the same Embind argument conversions with ordinary closures.
replaceBetween('function newFunc(', 'var ensureOverloadTable=', `
function craftInvokerFunction(humanName, types, classType, invoker, target) {
  if (types.length < 2) throwBindingError('Missing Embind argument types');
  const method = types[1] !== null && classType !== null;
  const stackRequired = usesDestructorStack(types);
  const returns = types[0].name !== 'void';
  return createNamedFunction(humanName, function (...args) {
    const stack = stackRequired ? [] : null;
    const values = [target];
    const first = method ? 1 : 2;
    for (let i = first; i < types.length; i++) {
      values.push(types[i].toWireType(stack, i === 1 ? this : args[i-2]));
    }
    const result = invoker(...values);
    if (stackRequired) runDestructors(stack);
    else {
      for (let i = first; i < types.length; i++) {
        const release = types[i].destructorFunction;
        if (release !== null) release(values[1 + i - first]);
      }
    }
    if (returns) return types[0].fromWireType(result);
  });
}
`);

// Resolve callbacks using ordinary JS invocation and fixed typed-array offsets.
replaceBetween('var __emval_get_method_caller=', 'var __emval_get_property=', `
var __emval_get_method_caller = (argCount, address, kind) => {
  const types = emval_lookupTypes(argCount,address);
  const retType = types.shift();
  const name = 'methodCaller<(' + types.map(t=>t.name).join(', ') + ') => ' + retType.name + '>';
  return emval_addMethodCaller(createNamedFunction(name, function (obj, func, destructors, pointer) {
    const args = [];
    for (const type of types) {
      args.push(type.readValueFromPointer(pointer));
      pointer += type.argPackAdvance;
    }
    const result = kind === 1 ? Reflect.construct(func,args)
      : kind === 0 ? Reflect.apply(func,obj,args) : func.call(...args);
    if (!retType.isVoid) return emval_returnValue(retType,destructors,result);
  }));
};
`);
text=text.replace('return function(){return Function}()("return this")()', 'return self');
text='/* Local CSP-compatible Embind adapters. See NOTICE.txt and rebuild-glue.mjs (2026-12-10). */\n'+text;
await writeFile(outputPath,text);