import React, { useEffect } from 'react';
import { keyframes, styled } from '../../theme/stitches.config.js';
import { Cross2Icon, ExternalLinkIcon } from '@radix-ui/react-icons';
import IconButton from '../../components/IconButton.jsx';
import Button from '../../components/Button.jsx';
import Callout from '../../components/Callout.jsx';
import {
  STAGE_COLORS,
  UNSET_STAGE_COLOR,
  capitalize,
  formatLocationName,
  formatNumber,
  formatUseCase,
  projectUrl,
} from './adminUtils.js';

export const DRAWER_WIDTH = 360;

const slideIn = keyframes({
  from: { transform: 'translateX(100%)' },
  to: { transform: 'translateX(0)' },
});

const Drawer = styled('aside', {
  position: 'absolute',
  top: 0,
  right: 0,
  bottom: 0,
  width: `${DRAWER_WIDTH}px`,
  maxWidth: '100%',
  zIndex: 2,
  display: 'flex',
  flexDirection: 'column',
  backgroundColor: '$loContrast',
  boxShadow: '-4px 0 16px rgba(0, 0, 0, 0.2)',
  animation: `${slideIn} 200ms ease-out`,
  fontFamily: '$roboto',
  color: '$textDark',
});

const Header = styled('div', {
  display: 'flex',
  alignItems: 'flex-start',
  gap: '$2',
  padding: '$3 $3 $2 $4',
  borderBottom: '1px solid $border',
});

const Title = styled('a', {
  flex: 1,
  fontSize: '$5',
  fontWeight: '$5',
  color: '$textDark',
  textDecoration: 'none',
  lineHeight: 1.3,
  wordBreak: 'break-word',
  '&:hover': { textDecoration: 'underline' },
  svg: { marginLeft: '$1', verticalAlign: 'middle', color: '$textMedium' },
});

const Body = styled('div', {
  flex: 1,
  overflowY: 'auto',
  padding: '$3 $4 $4',
  display: 'flex',
  flexDirection: 'column',
  gap: '$3',
  fontSize: '$3',
});

const Badges = styled('div', {
  display: 'flex',
  flexWrap: 'wrap',
  gap: '$1',
});

const Badge = styled('span', {
  display: 'inline-flex',
  alignItems: 'center',
  gap: '6px',
  padding: '2px $2',
  borderRadius: '$1',
  fontSize: '$2',
  backgroundColor: '$gray3',
  color: '$textDark',
});

const StageDot = styled('span', {
  width: '8px',
  height: '8px',
  borderRadius: '$round',
});

const FieldLabel = styled('div', {
  fontSize: '$2',
  fontWeight: '$4',
  color: '$textMedium',
  textTransform: 'uppercase',
  letterSpacing: '0.5px',
  marginBottom: '2px',
});

const FieldValue = styled('div', {
  lineHeight: 1.5,
  whiteSpace: 'pre-wrap',
  wordBreak: 'break-word',
  variants: {
    muted: { true: { color: '$textLight', fontStyle: 'italic' } },
  },
});

const StatsGrid = styled('div', {
  display: 'grid',
  gridTemplateColumns: '1fr 1fr',
  gap: '$2',
});

const Stat = styled('div', {
  padding: '$2',
  border: '1px solid $border',
  borderRadius: '$1',
  span: { display: 'block' },
});

const StatValue = styled('span', {
  fontFamily: '$mono',
  fontWeight: '$5',
  fontSize: '$4',
});

const StatDetail = styled('span', {
  fontSize: '$2',
  color: '$textLight',
});

const Field = ({ label, children, fallback = 'Not set' }) => (
  <div>
    <FieldLabel>{label}</FieldLabel>
    {children ? <FieldValue>{children}</FieldValue> : <FieldValue muted>{fallback}</FieldValue>}
  </div>
);

const ProjectDetailsDrawer = ({ project, onClose, onShowInTable }) => {
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  const { pointOfContact: poc } = project;
  const reviewedPct =
    project.imageCount > 0 ? Math.round((project.imagesReviewed / project.imageCount) * 100) : null;

  return (
    <Drawer aria-label={`${project.projectName} details`}>
      <Header>
        <Title href={projectUrl(project.projectId)} target="_blank" rel="noopener noreferrer">
          {project.projectName}
          <ExternalLinkIcon />
        </Title>
        <IconButton variant="ghost" size="small" onClick={onClose} aria-label="Close details">
          <Cross2Icon />
        </IconButton>
      </Header>
      <Body>
        <Badges>
          <Badge>
            <StageDot css={{ backgroundColor: STAGE_COLORS[project.stage] ?? UNSET_STAGE_COLOR }} />
            {capitalize(project.stage)}
          </Badge>
          <Badge>{capitalize(project.type)}</Badge>
          {project.useCases?.map((uc) => (
            <Badge key={uc}>{formatUseCase(uc)}</Badge>
          ))}
        </Badges>

        {project.missingMetadata?.length > 0 && (
          <Callout type="warning" title="Missing metadata">
            <p>Missing {project.missingMetadata.join(', ')}.</p>
          </Callout>
        )}

        <Field label="Internal description">{project.internalDescription}</Field>
        <Field label="Organization">{project.organization}</Field>
        <Field label="Location">{formatLocationName(project)}</Field>
        <Field label="Point of contact">
          {(poc?.name || poc?.email) && (
            <>
              {poc.name}
              {poc.email && (
                <>
                  {poc.name && ' '}(<a href={`mailto:${poc.email}`}>{poc.email}</a>)
                </>
              )}
            </>
          )}
        </Field>

        <StatsGrid>
          <Stat>
            <FieldLabel>Images</FieldLabel>
            <StatValue>{formatNumber(project.imageCount)}</StatValue>
            {reviewedPct != null && <StatDetail>{reviewedPct}% reviewed</StatDetail>}
          </Stat>
          <Stat>
            <FieldLabel>New images</FieldLabel>
            <StatValue>{formatNumber(project.imagesAddedSinceLastSnapshot)}</StatValue>
            <StatDetail>since last snapshot</StatDetail>
          </Stat>
          <Stat>
            <FieldLabel>Cameras</FieldLabel>
            <StatValue>{formatNumber(project.cameraCount)}</StatValue>
            <StatDetail>{formatNumber(project.wirelessCameraCount)} wireless</StatDetail>
          </Stat>
          <Stat>
            <FieldLabel>Users</FieldLabel>
            <StatValue>{formatNumber(project.userCount)}</StatValue>
          </Stat>
        </StatsGrid>

        <Field label="Description">{project.description}</Field>

        <Button size="small" onClick={() => onShowInTable(project.projectId)}>
          Show in table
        </Button>
      </Body>
    </Drawer>
  );
};

export default ProjectDetailsDrawer;
