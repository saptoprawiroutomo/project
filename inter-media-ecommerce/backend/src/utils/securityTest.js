// Security testing utilities for development environment
const { logger } = require('./logger');

// Test security headers
const testSecurityHeaders = (req, res) => {
  const requiredHeaders = [
    'X-Content-Type-Options',
    'X-Frame-Options',
    'X-XSS-Protection',
    'Strict-Transport-Security',
    'Content-Security-Policy',
    'Referrer-Policy'
  ];

  const headerResults = {};
  let allHeadersPresent = true;

  requiredHeaders.forEach(header => {
    const value = res.get(header);
    headerResults[header] = {
      present: !!value,
      value: value || 'Not set'
    };
    
    if (!value) {
      allHeadersPresent = false;
    }
  });

  return {
    success: allHeadersPresent,
    headers: headerResults,
    score: Object.values(headerResults).filter(h => h.present).length,
    total: requiredHeaders.length
  };
};

// Test CORS configuration
const testCORS = (req, res) => {
  const corsHeaders = {
    'Access-Control-Allow-Origin': res.get('Access-Control-Allow-Origin'),
    'Access-Control-Allow-Methods': res.get('Access-Control-Allow-Methods'),
    'Access-Control-Allow-Headers': res.get('Access-Control-Allow-Headers'),
    'Access-Control-Allow-Credentials': res.get('Access-Control-Allow-Credentials')
  };

  const origin = req.get('Origin');
  const isOriginAllowed = corsHeaders['Access-Control-Allow-Origin'] === origin || 
                         corsHeaders['Access-Control-Allow-Origin'] === '*';

  return {
    origin: origin || 'No origin header',
    allowed: isOriginAllowed,
    headers: corsHeaders
  };
};

// Test for information disclosure
const testInformationDisclosure = (req, res) => {
  const sensitiveHeaders = [
    'X-Powered-By',
    'Server',
    'X-AspNet-Version',
    'X-AspNetMvc-Version'
  ];

  const disclosedInfo = {};
  let hasDisclosure = false;

  sensitiveHeaders.forEach(header => {
    const value = res.get(header);
    if (value) {
      disclosedInfo[header] = value;
      hasDisclosure = true;
    }
  });

  return {
    secure: !hasDisclosure,
    disclosedHeaders: disclosedInfo,
    message: hasDisclosure ? 'Information disclosure detected' : 'No information disclosure'
  };
};

// Test Content Security Policy
const testCSP = (req, res) => {
  const csp = res.get('Content-Security-Policy');
  
  if (!csp) {
    return {
      present: false,
      secure: false,
      message: 'Content Security Policy not set'
    };
  }

  const directives = csp.split(';').map(d => d.trim());
  const analysis = {
    hasDefaultSrc: directives.some(d => d.startsWith('default-src')),
    hasScriptSrc: directives.some(d => d.startsWith('script-src')),
    hasObjectSrc: directives.some(d => d.startsWith('object-src')),
    allowsUnsafeInline: csp.includes("'unsafe-inline'"),
    allowsUnsafeEval: csp.includes("'unsafe-eval'"),
    upgradesInsecureRequests: csp.includes('upgrade-insecure-requests')
  };

  const score = Object.values(analysis).filter(Boolean).length;
  
  return {
    present: true,
    policy: csp,
    analysis,
    score,
    recommendations: generateCSPRecommendations(analysis)
  };
};

// Generate CSP recommendations
const generateCSPRecommendations = (analysis) => {
  const recommendations = [];
  
  if (!analysis.hasDefaultSrc) {
    recommendations.push('Add default-src directive');
  }
  
  if (!analysis.hasScriptSrc) {
    recommendations.push('Add script-src directive');
  }
  
  if (!analysis.hasObjectSrc) {
    recommendations.push('Add object-src directive (recommend "none")');
  }
  
  if (analysis.allowsUnsafeInline) {
    recommendations.push('Remove unsafe-inline from script-src and style-src');
  }
  
  if (analysis.allowsUnsafeEval) {
    recommendations.push('Remove unsafe-eval from script-src');
  }
  
  return recommendations;
};

// Comprehensive security test
const runSecurityTests = (req, res) => {
  const results = {
    timestamp: new Date().toISOString(),
    url: req.originalUrl,
    method: req.method,
    tests: {
      headers: testSecurityHeaders(req, res),
      cors: testCORS(req, res),
      informationDisclosure: testInformationDisclosure(req, res),
      csp: testCSP(req, res)
    }
  };

  // Calculate overall security score
  const headerScore = results.tests.headers.score / results.tests.headers.total;
  const cspScore = results.tests.csp.present ? 0.8 : 0;
  const disclosureScore = results.tests.informationDisclosure.secure ? 1 : 0;
  
  results.overallScore = Math.round(((headerScore + cspScore + disclosureScore) / 3) * 100);
  
  // Log security test results
  logger.info('Security test completed', {
    score: results.overallScore,
    url: req.originalUrl,
    ip: req.ip
  });

  return results;
};

// Security recommendations based on test results
const getSecurityRecommendations = (testResults) => {
  const recommendations = [];
  
  if (testResults.overallScore < 80) {
    recommendations.push('Overall security score is below 80%. Immediate attention required.');
  }
  
  if (!testResults.tests.headers.success) {
    recommendations.push('Missing critical security headers. Review helmet configuration.');
  }
  
  if (!testResults.tests.informationDisclosure.secure) {
    recommendations.push('Information disclosure detected. Remove sensitive headers.');
  }
  
  if (!testResults.tests.csp.present) {
    recommendations.push('Content Security Policy not implemented. Add CSP headers.');
  }
  
  if (testResults.tests.csp.analysis?.allowsUnsafeInline) {
    recommendations.push('CSP allows unsafe-inline. Consider using nonces or hashes.');
  }
  
  return recommendations;
};

module.exports = {
  testSecurityHeaders,
  testCORS,
  testInformationDisclosure,
  testCSP,
  runSecurityTests,
  getSecurityRecommendations
};
