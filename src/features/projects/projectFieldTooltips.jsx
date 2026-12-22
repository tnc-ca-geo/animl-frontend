import React from 'react';
import { styled } from '../../theme/stitches.config.js';

const TooltipBody = styled('div', {
  maxWidth: '350px',
  ul: {
    margin: '$2 0 0 0',
    paddingLeft: '$4',
  },
  li: {
    marginBottom: '$1',
  },
});

// Info tooltip content for the Create & Edit Project form fields
export const projectFieldTooltips = {
  name: (
    <TooltipBody>
      User-provided Project Name. Note: try to avoid using &quot;demo&quot; and &quot;test&quot; in
      the Project Names because while the Name can be changed later superficially, it doesn&apos;t
      get updated in many places in the app (image IDs, URLs, etc.).
    </TooltipBody>
  ),
  description: (
    <TooltipBody>
      User-provided Description of the Project. Currently isn&apos;t used much in the actual app.
    </TooltipBody>
  ),
  internalDescription: (
    <TooltipBody>
      Admin-facing summary of the Project. At a glance it should describe who manages the Project,
      what the camera data is being used for, and where the project touches down.
    </TooltipBody>
  ),
  type: (
    <TooltipBody>
      &quot;Internal&quot; Projects are Projects created by the Conservation Tech team or other
      developers for testing or demo purposes. All other Projects can be considered
      &quot;External&quot;.
    </TooltipBody>
  ),
  stage: (
    <TooltipBody>
      &quot;Demo&quot; indicates that a user is evaluating Animl and deciding whether or not to use
      it for their camera trap data processing. &quot;Production&quot; indicates that Animl is being
      used in service of a real conservation objective. &quot;Demo&quot; Projects can always be
      updated to &quot;Production&quot; at a later date.
    </TooltipBody>
  ),
  useCases: (
    <TooltipBody>
      Apply one or more of the following use cases:
      <ul>
        <li>
          <strong>Biosecurity</strong>: invasive species monitoring, eradications
        </li>
        <li>
          <strong>Research</strong>: camera data is used in service of pure research projects, such
          as population/occupancy modeling
        </li>
        <li>
          <strong>Monitoring conservation interventions</strong>: cameras that are used to plan or
          assess the efficacy of conservation interventions such as wildlife crossings, artificial
          burrows, artificial water troughs, etc.
        </li>
        <li>
          <strong>Human-wildlife conflict mitigation</strong>: cameras used to detect and avert
          conflict between humans/livestock and animals
        </li>
        <li>
          <strong>Other</strong>: all other use cases
        </li>
      </ul>
    </TooltipBody>
  ),
  organization: (
    <TooltipBody>
      Note: for larger institutions, &quot;Organization&quot; does not necessarily mean the parent
      organization/entity. For example, each TNC BU has its own &quot;Organization&quot;, as do
      specific NPS parks.
    </TooltipBody>
  ),
  availableMLModels: (
    <TooltipBody>The models the users of this Project have access to.</TooltipBody>
  ),
};
