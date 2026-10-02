/**
 * The step-through visualizer (SPEC 5.11, milestone 7) for lessons, the playground and
 * challenges:
 *
 *   <VisualizeButton files={files} mode="console" />            // button + dialog
 *   <VisualizerDialog open onOpenChange files mode />           // controlled dialog
 *   <Visualizer files={files} mode="console" initialStep={0} /> // inline
 *
 * Content embeds it with `example: { files, mode, visualize: true }` (the lesson player renders
 * the button next to Run and Reset). Prepared examples: `lib/tracer/examples.ts`.
 */
export { Visualizer, type VisualizerProps } from "./Visualizer";
export { VisualizerDialog } from "./VisualizerDialog";
export { VisualizeButton } from "./VisualizeButton";
