import React from 'react';
import {Composition, CalculateMetadataFunction} from 'remotion';
import {Montage, MontageProps} from './Montage';
import {Creation, CreationProps} from './Creation';
import {computePlan} from '../shared/plan';
import {creationDuration} from '../shared/scenes';
import {defaultSettings, FORMAT_SIZE, Project} from '../shared/types';

const calcMontage: CalculateMetadataFunction<MontageProps> = ({props}) => {
  const plan = computePlan(props.project.clips, props.project.settings);
  return {durationInFrames: Math.max(1, Math.round(plan.duration * plan.fps)), fps: plan.fps, width: plan.width, height: plan.height};
};

const calcCreation: CalculateMetadataFunction<CreationProps> = ({props}) => {
  const st = props.project.settings;
  const d = props.project.creation ? creationDuration(props.project.creation) : 3;
  return {durationInFrames: Math.max(1, Math.round(d * st.fps)), fps: st.fps, ...FORMAT_SIZE[st.format]};
};

const vide: Project = {id: 'vide', name: 'Vide', createdAt: '', updatedAt: '', clips: [], settings: defaultSettings(), exports: []};

export const Root: React.FC = () => (
  <>
    <Composition id="Montage" component={Montage} durationInFrames={30} fps={30} width={1080} height={1920} defaultProps={{project: vide, mediaBase: ''}} calculateMetadata={calcMontage} />
    <Composition id="Creation" component={Creation} durationInFrames={30} fps={30} width={1080} height={1920} defaultProps={{project: vide, mediaBase: ''}} calculateMetadata={calcCreation} />
  </>
);
