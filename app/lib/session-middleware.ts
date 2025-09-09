/**
 * Client-side session validation utility
 */
export const clientSessionValidation = {
  /**
   * Check if user has a valid session
   */
  async checkSession(): Promise<{ valid: boolean; sessionId?: string; error?: string }> {
    try {
      const response = await fetch('/api/session');
      const data = await response.json();
      
      if (response.ok && data.valid) {
        return { valid: true, sessionId: data.sessionId };
      } else {
        return { valid: false, error: data.error || 'Session invalid' };
      }
    } catch (error) {
      console.error('Session check error:', error);
      return { valid: false, error: 'Failed to check session' };
    }
  },

  /**
   * Redirect to connect page if session is invalid
   */
  async redirectIfNoSession(router: any): Promise<boolean> {
    const sessionCheck = await this.checkSession();
    if (!sessionCheck.valid) {
      console.log('No valid session found, redirecting to connect page');
      router.push('/connect');
      return false;
    }
    return true;
  },

  /**
   * Make an API call with session validation
   */
  async apiCall(url: string, options: RequestInit = {}): Promise<Response> {
    const response = await fetch(url, options);
    
    if (response.status === 401) {
      console.log('API call returned 401, redirecting to connect');
      if (typeof window !== 'undefined') {
        window.location.href = '/connect';
      }
    }
    
    return response;
  }
};
