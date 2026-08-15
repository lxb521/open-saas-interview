import { type Spec } from '@wasp.sh/spec';
import { promptOptimizerSpec } from './prompt-optimizer/prompt-optimizer.wasp';
import { animationGeneratorSpec } from './animation-generator/animation-generator.wasp';
import { videoConverterSpec } from './video-converter/video-converter.wasp';

// ============================================================================
// AI Content Platform - Combined Spec
// Aggregates all AI content feature specs into a single export
// ============================================================================

// Combine all AI content specs into one array
export const aiContentSpec: Spec = [
  ...promptOptimizerSpec,
  ...animationGeneratorSpec,
  ...videoConverterSpec,
];
