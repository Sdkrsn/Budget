import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.siddharth.expensetracker',
  appName: 'Expenses',
  webDir: 'dist',
  server: {
    androidScheme: 'https',
  },
};

export default config;
