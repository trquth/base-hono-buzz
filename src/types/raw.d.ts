/** Vite `?raw` imports: the file's text, inlined into the bundle. */
declare module '*.svg?raw' {
  const text: string
  export default text
}
