import vue from 'eslint-plugin-vue'
import globals from 'globals'

export default [
  { ignores: ['dist*/**', 'public/**'] },
  ...vue.configs['flat/essential'],
  {
    files: ['src/**/*.{js,vue}'],
    languageOptions: { globals: globals.browser },
    rules: { 'no-undef': 'error', 'vue/multi-word-component-names': 'off' }
  }
]
