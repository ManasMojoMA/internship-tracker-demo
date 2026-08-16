/**
 * The tabs the Sheets mirror writes to, and the columns each one carries.
 *
 * Generated from every syncToSheet() call site in server/, so the headers match
 * what the app actually writes rather than what someone remembered to document.
 * The first column in each list is the key the sync matches rows on.
 *
 * Why this file exists: the mirror addressed tabs by name via
 * doc.sheetsByTitle[name] and only ever created one of them, Sync_Error_Log.
 * Every other tab had to be made by hand with exactly the right headers, and if
 * it was missing the write logged a warning nobody would see and moved on. A
 * fresh Sheet therefore mirrored nothing at all, silently.
 */
export const SHEET_TABS: Record<string, string[]> = {
  Audit_Logs: ["Log_ID", "User_Name", "Field_Changed", "New_Value", "IP_Address", "Timestamp"],
  Core_Task_Log: ["Log_ID", "Student_ID", "Report_Number", "Date_Range", "Task_Details", "Manager_Name", "Manager_Email", "Company_Name", "Submitted_At"],
  Email_Queue: ["Queue_ID", "To_Email", "Subject", "Status", "Attempts", "Created_At"],
  Email_Verification: ["Token", "Expires_At", "Used"],
  Faculty_Allocation: ["Allocation_ID", "Specialisation", "Approved_By"],
  Faculty_Master: ["Faculty_ID", "Contact_Number", "Account_Status", "Created_By"],
  Field_Edit_History: ["Edit_ID", "Student_ID", "Field_Name", "Original_Value", "New_Value", "Edited_By_Role", "Edited_By_Name", "Edited_By_ID", "Edited_At"],
  Final_Evaluations: ["Evaluation_ID", "Status", "Marks", "Feedback", "Reviewed_At", "File_URL"],
  Form_Settings: ["Setting_Key", "Last_Updated_By"],
  HR_Details: ["Student_ID", "HR_Email", "HR_Phone"],
  Manager_Details: ["Student_ID", "Manager_Designation", "Manager_Email", "Manager_Phone", "Details_Provided", "Updated_By"],
  Password_Reset: ["Token", "Expires_At", "Used"],
  Performance_Review: ["Review_ID", "Student_ID", "Reviewer", "Rating", "Comments", "Reviewed_At"],
  Specialisations: ["Name"],
  Students: ["Student_ID", "Email", "Admission_Year", "Specialisation", "Designation", "Start_Date", "Reporting_Frequency", "Registration_Status", "Assigned_Faculty_ID", "Submitted_After_Deadline", "Created_At", "Final_Sign_Off", "Source_Of_Internship", "Self_Declaration", "Program", "Section", "Company", "Offer_Letter_URL", "End_Date", "Updated_At"],
  Sync_Error_Log: ["Timestamp", "Sheet_Name", "Operation", "Key_Value", "Error_Message", "Payload"],
  User_Accounts: ["User_ID", "Email", "Role", "Email_Verified", "Account_Status", "Last_Login", "Password_Hash"],
  Verification_Status: ["Student_ID", "Verification_ID", "Faculty_ID", "Rejected_Fields", "Rejection_Comments", "Reviewed_At", "Status"],
};

export type SheetTabName = keyof typeof SHEET_TABS;
