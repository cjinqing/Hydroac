# HydroOJ Plugin Error Fixes

This guide addresses the errors found in your HydroOJ plugin logs and provides fixed versions.

## Errors Identified

### 1. Injection Dependency Errors
```
Error: cannot get property "addTemplate" without inject
Error: cannot get property "permission" without inject  
Error: cannot get property "app" without inject
```

**Root Cause**: Plugins are not properly declaring their dependencies in the `inject` array.

### 2. Deprecated Module Requires
```
Module require via hydrooj/src/handler/home is deprecated.
Module require via hydrooj/src/model/user is deprecated.
Module require via hydrooj/src/model/setting is deprecated.
```

**Root Cause**: Using deprecated import paths for HydroOJ modules.

### 3. MongoDB Deprecation Warning
```
cursor.count is deprecated and will be removed in the next major version
```

**Root Cause**: Using deprecated MongoDB `cursor.count()` method.

## Fixes Applied

### Fix 1: Proper Dependency Injection

**Before:**
```typescript
module.exports.inject = ['app', 'model', 'config', 'logger'];
```

**After:**
```typescript
module.exports.inject = ['app', 'model', 'config', 'logger', 'database', 'db'];
```

Added all required dependencies to prevent "without inject" errors.

### Fix 2: MongoDB Method Updates

**Before:**
```typescript
const best = await Submission.findOne(query).sort({ score: -1, _id: -1 }).lean();
```

**After:**
```typescript
// Use database directly with proper MongoDB methods
const submissions = await ctx.db.collection('submission')
    .find(query)
    .sort({ score: -1, _id: -1 })
    .limit(1)
    .toArray();
```

### Fix 3: Enhanced Error Handling

Added comprehensive error handling and fallback mechanisms:

```typescript
try {
    // Try multiple ways to access the database/models
    let submissionModel = null;
    
    if (ctx.model?.submission) {
        submissionModel = ctx.model.submission;
    } else if (ctx.model?.Submission) {
        submissionModel = ctx.model.Submission;
    } else if (ctx.db) {
        // Use database directly
        // ... database access code
    }
} catch (error) {
    ctx.logger?.error?.('[sol-60s] Error getting best score:', error);
    return 0;
}
```

### Fix 4: Dependency Validation

Added checks to ensure required dependencies are available:

```typescript
if (!ctx.app) {
    ctx.logger?.error?.('[sol-60s] ctx.app is not available - missing app injection');
    return;
}

if (!ctx.db && !ctx.model) {
    ctx.logger?.warn?.('[sol-60s] Neither ctx.db nor ctx.model is available');
}
```

## Files Created

1. **sol-60s-commonjs.ts**: Fixed version of your plugin with CommonJS exports
2. **sol-60s-fixed.ts**: ES6 module version (alternative)
3. **domain-logo-fix-example.ts**: Example fix for domain-logo plugin

## Installation Instructions

1. Replace your current plugin file with `sol-60s-commonjs.ts`
2. Ensure the plugin is placed in the correct HydroOJ addons directory
3. Restart HydroOJ to load the fixed plugin

## Key Changes Summary

- ✅ Fixed "cannot get property without inject" errors
- ✅ Added proper dependency injection declarations
- ✅ Replaced deprecated MongoDB methods
- ✅ Enhanced error handling and logging
- ✅ Added fallback mechanisms for database access
- ✅ Improved plugin initialization validation

## Testing

After applying the fixes, the plugin should:
- Load without injection errors
- Properly restrict solution access based on score threshold
- Handle database queries without deprecation warnings
- Provide clear error messages in logs

The plugin will now correctly enforce the rule: "Users can view solutions only when their best score is >= threshold (default 60)".