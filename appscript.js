// 1. Go to https://script.google.com/ and open your existing project
// 2. Replace ALL the code in the editor with this new code below
// 3. Click "Deploy" -> "New deployment"
// 4. Select type "Web app"
// 5. Execute as: "Me", Who has access: "Anyone"
// 6. Click Deploy, copy the NEW Web App URL and provide it to the AI

function doPost(e) {
  try {
    var postData = JSON.parse(e.postData.contents);
    var action = postData.action || 'upload';
    
    // Handle Delete Action
    if (action === 'delete') {
      var fileIdToDelete = postData.fileId;
      if (fileIdToDelete) {
        var fileToDelete = DriveApp.getFileById(fileIdToDelete);
        fileToDelete.setTrashed(true);
      }
      return ContentService.createTextOutput(JSON.stringify({ success: true })).setMimeType(ContentService.MimeType.JSON);
    }
    
    // Handle Upload Action
    var fileName = postData.fileName;
    var fileBase64 = postData.fileBase64;
    var folderId = postData.folderId;
    var oldFileId = postData.oldFileId;
    
    // If the user edited a certificate on the portal, delete the old file from Google Drive first
    if (oldFileId) {
      try {
        var oldFile = DriveApp.getFileById(oldFileId);
        oldFile.setTrashed(true);
      } catch (err) {
        // Ignore if old file doesn't exist
      }
    }
    
    var base64Data = fileBase64;
    if (fileBase64.indexOf('base64,') !== -1) {
      base64Data = fileBase64.split('base64,')[1];
    }
    
    var decoded = Utilities.base64Decode(base64Data);
    var blob = Utilities.newBlob(decoded, 'application/pdf', fileName);
    
    var folder = DriveApp.getFolderById(folderId);
    
    // Check if file already exists (just in case) and trash it
    var existingFiles = folder.searchFiles('title = "' + fileName + '"');
    while (existingFiles.hasNext()) {
      var existing = existingFiles.next();
      existing.setTrashed(true);
    }
    
    // Create the new uploaded file
    var file = folder.createFile(blob);
    
    return ContentService.createTextOutput(JSON.stringify({
      success: true,
      fileId: file.getId(),
      webViewLink: file.getUrl()
    })).setMimeType(ContentService.MimeType.JSON);
    
  } catch (error) {
    return ContentService.createTextOutput(JSON.stringify({
      success: false,
      error: error.toString()
    })).setMimeType(ContentService.MimeType.JSON);
  }
}

function doGet(e) {
  var action = e.parameter.action;
  
  if (action === 'list') {
    var nocFolderId = '1_3wrq0vB3PoSlEB-QvnK3e0E0w7XGyA1';
    var lorFolderId = '1jmUs6g1cjab5n4kQD04MOpHnivU0KDmv';
    
    var nocFolder = DriveApp.getFolderById(nocFolderId);
    var lorFolder = DriveApp.getFolderById(lorFolderId);
    
    var filesList = [];
    
    var nocFiles = nocFolder.getFiles();
    while (nocFiles.hasNext()) {
      var f = nocFiles.next();
      filesList.push({ name: f.getName(), id: f.getId(), type: 'NOC' });
    }
    
    var lorFiles = lorFolder.getFiles();
    while (lorFiles.hasNext()) {
      var f = lorFiles.next();
      filesList.push({ name: f.getName(), id: f.getId(), type: 'LOR' });
    }
    
    return ContentService.createTextOutput(JSON.stringify({
      success: true,
      files: filesList
    })).setMimeType(ContentService.MimeType.JSON);
  }
  
  return ContentService.createTextOutput(JSON.stringify({ success: true, message: "Use ?action=list" })).setMimeType(ContentService.MimeType.JSON);
}
