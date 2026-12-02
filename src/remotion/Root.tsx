import React from 'react';
import {Composition, CalculateMetadataFunction} from 'remotion';
import {Montage, MontageProps} from './Montage';
import {computePlan} from '../shared/plan';
import {defaultSettings} from '../shared/types';

const calc: CalculateMetadataFunction<MontageProps> = ({props}) => {
  const plan = computePlan(props.project.clips, props.project.settings);
  return {durationInFrames: Math.max(1, Math.round(plan.duration * plan.fps)), fps: plan.fps, width: plan.width, height: plan.height};
};

const vide: MontageProps = {
  mediaBase: '',
  project: {id: 'vide', name: 'Vide', createdAt: '', updatedAt: '', clips: [], settings: defaultSettings(), exports: []},
};

export const Root: React.FC = () => (
  <Composition id="Montage" component={Montage} durationInFrames={30} fps={30} width={1080} height={1920} defaultProps={vide} calculateMetadata={calc} />
);
