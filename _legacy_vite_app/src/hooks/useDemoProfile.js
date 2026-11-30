import { useContext } from 'react';
import { DemoProfileContext } from '../context/DemoProfileContext.jsx';

export function useDemoProfile() {
  const context = useContext(DemoProfileContext);
  if (!context) {
    throw new Error('useDemoProfile must be used within a DemoProfileProvider');
  }
  return context;
}

export default useDemoProfile;
