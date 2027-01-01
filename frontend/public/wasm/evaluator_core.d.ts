/* tslint:disable */
/* eslint-disable */

export function check_script_wasm(script: string, saved: any, symbols: any): any;

/**
 * The script with everything that somebody else needs to run it
 */
export function complete_script_wasm(script: string, saved: any): string;

/**
 * Runs a script. A mistake in it rejects the promise with { message, start, end, line }.
 * A bug in the engine panics: the message goes to the global function `onEvaluatorPanic`,
 * and the caller has to load a fresh instance (see evaluator-worker.js).
 */
export function evaluate_script_wasm(script: string, context: any): Promise<any>;

/**
 * Adds the brackets that a script from before version 2 needs. Returns scripts it can't read as they are.
 */
export function upgrade_script_wasm(script: string): string;

export type InitInput = RequestInfo | URL | Response | BufferSource | WebAssembly.Module;

export interface InitOutput {
    readonly memory: WebAssembly.Memory;
    readonly check_script_wasm: (a: number, b: number, c: any, d: any) => [number, number, number];
    readonly complete_script_wasm: (a: number, b: number, c: any) => [number, number, number, number];
    readonly evaluate_script_wasm: (a: number, b: number, c: any) => any;
    readonly upgrade_script_wasm: (a: number, b: number) => [number, number];
    readonly wasm_bindgen_b89698a14a90a9fd___convert__closures_____invoke___js_sys_6d7b02b909fe0054___Function_fn_wasm_bindgen_b89698a14a90a9fd___JsValue_____wasm_bindgen_b89698a14a90a9fd___sys__Undefined___js_sys_6d7b02b909fe0054___Function_fn_wasm_bindgen_b89698a14a90a9fd___JsValue_____wasm_bindgen_b89698a14a90a9fd___sys__Undefined_______true_: (a: number, b: number, c: any, d: any) => void;
    readonly wasm_bindgen_b89698a14a90a9fd___convert__closures_____invoke___wasm_bindgen_b89698a14a90a9fd___JsValue__core_6a51abefd5362b2___result__Result_____wasm_bindgen_b89698a14a90a9fd___JsError___true_: (a: number, b: number, c: any) => [number, number];
    readonly __wbindgen_malloc: (a: number, b: number) => number;
    readonly __wbindgen_realloc: (a: number, b: number, c: number, d: number) => number;
    readonly __wbindgen_free: (a: number, b: number, c: number) => void;
    readonly __wbindgen_exn_store: (a: number) => void;
    readonly __externref_table_alloc: () => number;
    readonly __wbindgen_externrefs: WebAssembly.Table;
    readonly __wbindgen_destroy_closure: (a: number, b: number) => void;
    readonly __externref_table_dealloc: (a: number) => void;
    readonly __wbindgen_start: () => void;
}

export type SyncInitInput = BufferSource | WebAssembly.Module;

/**
 * Instantiates the given `module`, which can either be bytes or
 * a precompiled `WebAssembly.Module`.
 *
 * @param {{ module: SyncInitInput }} module - Passing `SyncInitInput` directly is deprecated.
 *
 * @returns {InitOutput}
 */
export function initSync(module: { module: SyncInitInput } | SyncInitInput): InitOutput;

/**
 * If `module_or_path` is {RequestInfo} or {URL}, makes a request and
 * for everything else, calls `WebAssembly.instantiate` directly.
 *
 * @param {{ module_or_path: InitInput | Promise<InitInput> }} module_or_path - Passing `InitInput` directly is deprecated.
 *
 * @returns {Promise<InitOutput>}
 */
export default function __wbg_init (module_or_path?: { module_or_path: InitInput | Promise<InitInput> } | InitInput | Promise<InitInput>): Promise<InitOutput>;
