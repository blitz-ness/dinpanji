import type { ConfigPlugin } from 'expo/config-plugins';

declare const withReleaseSigning: ConfigPlugin;
export default withReleaseSigning;
export declare function addReleaseSigning(gradle: string): string;
