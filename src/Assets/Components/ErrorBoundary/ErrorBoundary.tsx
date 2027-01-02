import { Component, type ErrorInfo } from 'react';
import { Box, Typography, Button } from '@mui/material';
import { styles } from './ErrorBoundary.styles';
import type { ErrorBoundaryProps, ErrorBoundaryState } from './ErrorBoundary.type';
import { ERROR_BOUNDARY_DEFAULTS } from './ErrorBoundary.const';
import { createDebugger, DebugSeverity } from '@/Assets/debugUtils';
import { captureErrorSessionCleanup, logoutToLogin } from '@/Services/Auth/hooks/useLogout/useLogout';
const logger = createDebugger('ErrorBoundary');


class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  public override state: ErrorBoundaryState = {
    hasError: false,
    error: null,
  };

  public static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, error };
  }

  private clearSession!: () => void;

  public override componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    this.clearSession = captureErrorSessionCleanup();
    logger.logEventForDebug(DebugSeverity.DANGER, 'ErrorBoundary caught an error:', error, errorInfo);
  }

  private handleRetry = () => {
    window.location.reload();
  };

  public override render() {
    if (this.state.hasError) {
      return (
        <Box role="alert" sx={styles.container}>
          <Typography variant="h5" component="h2" sx={styles.title}>
            {ERROR_BOUNDARY_DEFAULTS.defaultTitle}
          </Typography>
          <Typography variant="body1" sx={styles.message}>
            {ERROR_BOUNDARY_DEFAULTS.defaultMessage}
          </Typography>
          <Button variant="contained" onClick={this.handleRetry} sx={styles.button}>
            {ERROR_BOUNDARY_DEFAULTS.retryButtonText}
          </Button>
          <Button data-testid="error-boundary-login" onClick={() => logoutToLogin(this.clearSession)} sx={styles.button}>
            Войти в другой аккаунт
          </Button>
        </Box>
      );
    }

    return this.props.children;
  }
}

export default ErrorBoundary;
