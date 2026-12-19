/* The one file to change if you move things around.
   dataRepo: your PRIVATE repo that holds your data and sends reminders.
   appRepo:  this PUBLIC repo (just the app's code). */
window.HOUSE_CONFIG = {
  appName: "Tea House",
  dataRepo: "ProperW/Tea-House-Maintenance-Dashboard",
  appRepo: "ProperW/tea-house-app",
  branch: "main",
  dataPath: "data/house.json",
  pushPath: "data/push.json",
  statePath: "data/reminder-state.json",
  picturePath: "data/house-picture.jpg",
  workflowFile: "reminders.yml"
};
