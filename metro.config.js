// metro.config.js
const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);

config.resolver.extraNodeModules = {
    ...config.resolver.extraNodeModules,
    stream: require.resolve('readable-stream'),
    events: require.resolve('events'),
    process: require.resolve('process/browser'),
};

module.exports = config;