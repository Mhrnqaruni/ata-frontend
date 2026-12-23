// A text field that shows a live rendered preview underneath when the text contains a maths formula.
// Used for question and answer text in the assessment and quiz screens.
// Area: platform

import React from 'react';
import { TextField, Box, Typography } from '@mui/material';
import MathTextDisplay from './MathTextDisplay';
import { normalizeMathText } from '../../utils/mathRenderer';

/**
 * TextField with live math formula preview
 * Shows rendered preview when $ or $$ is detected
 * `displayFractions` goes to the preview only, never to the TextField (see MathTextDisplay). The preview keeps the text's
 * own lines, so a scheme of several lines doesn't read as one paragraph.
 */
const MathInputWithPreview = ({ value, onChange, label, placeholder, helperText, displayFractions, ...props }) => {
  const sourceValue = typeof value === 'string' ? value : value == null ? '' : JSON.stringify(value);
  const showPreview = /\$|\\\(|\\\[/.test(sourceValue) || normalizeMathText(sourceValue) !== sourceValue;

  return (
    <Box sx={{ minWidth: 0, maxWidth: '100%' }}>
      <TextField
        fullWidth
        value={sourceValue}
        onChange={onChange}
        label={label}
        placeholder={placeholder}
        helperText={helperText}
        {...props}
      />
      {showPreview && (
        <Box
          sx={{
            minWidth: 0,
            maxWidth: '100%',
            overflowX: 'auto',
            mt: 1,
            p: 2,
            border: '1px solid',
            borderColor: 'divider',
            borderRadius: 1,
            bgcolor: 'action.hover',
          }}
        >
          <Typography variant="caption" color="text.secondary" sx={{ mb: 1, display: 'block' }}>
            Preview:
          </Typography>
          <MathTextDisplay text={sourceValue} displayFractions={displayFractions} style={{ whiteSpace: 'pre-line' }} />
        </Box>
      )}
    </Box>
  );
};

export default MathInputWithPreview;
