declare module 'desmos' {
  const desmos: {
    GraphingCalculator: (element: HTMLElement) => {
      destroy: () => void;
      setExpression: (expression: { id: string; latex: string }) => void;
    };
  };
  export default desmos;
}
