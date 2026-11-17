'use strict';

module.exports = {
  ...require('./property-validation-harness'),
  ...require('./golden-comparison-runner'),
  ...require('./career-v2-certification-harness'),
  ...require('./career-v2-local-evidence-provider'),
  ...require('./marriage-v2-certification-harness'),
  careerV2PrecisionCertification: require('./career-v2-precision-certification-harness'),
};
