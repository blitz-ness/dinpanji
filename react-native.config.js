// Apple Health is read through Nitro modules, which only iOS needs.
// Keep them out of the Android build so it stays as small and fast as before.
module.exports = {
  dependencies: {
    'react-native-nitro-modules': {
      platforms: { android: null },
    },
  },
};
