sap.ui.define([
  "sap/ui/core/mvc/Controller",
  "sap/ui/core/Fragment",
  "sap/ui/model/json/JSONModel",
  "sap/ui/model/Filter",
  "sap/ui/model/FilterOperator"
], function (Controller, Fragment, JSONModel, Filter, FilterOperator) {
  "use strict";

  return Controller.extend("app.tablesearch.controller.Table", {

    onInit: function () {
      // Ensure default model provides /connections (array of objects)
    },

    /* ---------------------------
       Helpers to clear inputs
       --------------------------- */
    _clearInlineInputs: function (aExceptIds) {
      const setIfAllowed = (id) => {
        if (!aExceptIds || aExceptIds.indexOf(id) === -1) {
          this.byId(id)?.setValue("");
        }
      };
      setIfAllowed("inAirline");
      setIfAllowed("inConn");
      setIfAllowed("inDepart");
      setIfAllowed("inArrival");
    },

    _clearDialogInputs: function (aExceptIds) {
      const setIfAllowed = (id) => {
        if (!aExceptIds || aExceptIds.indexOf(id) === -1) {
          this.byId(id)?.setValue("");
        }
      };
      setIfAllowed("dlgAirline");
      setIfAllowed("dlgConn");
      setIfAllowed("dlgDepart");
      setIfAllowed("dlgArrival");
    },

    _clearOtherInputs: function (sCurrentInputId) {
      // Clear all inline + dialog inputs EXCEPT the one used by value help
      const allIds = ["inAirline","inConn","inDepart","inArrival","dlgAirline","dlgConn","dlgDepart","dlgArrival"];
      allIds.forEach(id => {
        if (!sCurrentInputId || !id.endsWith(sCurrentInputId)) {
          this.byId(id)?.setValue("");
        }
      });
    },

    /* -----------------------------------------------
       Generic Value Help for all 4 inputs (no CustomData)
       ----------------------------------------------- */
    onValueHelpRequest: function (oEvent) {
      var oInput = oEvent.getSource();
      var sId = oInput.getId(); // e.g., "...inAirline", "...inConn", etc.
      var sField, sTitle;

      // Map by input ID (last part)
      if (sId.endsWith("inAirline") || sId.endsWith("dlgAirline")) {
        sField = "airline";            sTitle = "Select Airline";
      } else if (sId.endsWith("inConn") || sId.endsWith("dlgConn")) {
        sField = "connectionNumber";   sTitle = "Select Connection Number";
      } else if (sId.endsWith("inDepart") || sId.endsWith("dlgDepart")) {
        sField = "departCity";         sTitle = "Select Depart City";
      } else if (sId.endsWith("inArrival") || sId.endsWith("dlgArrival")) {
        sField = "arrivalCity";        sTitle = "Select Arrival City";
      } else {
        // fallback
        sField = "airline";            sTitle = "Select Value";
      }

      this._vhContext = { input: oInput, field: sField };

      // Read from default model
      var oModel = this.getView().getModel();
      var aData = (oModel && oModel.getProperty("/connections")) || [];

      // Distinct list for selected field
      var seen = Object.create(null);
      var aDistinct = [];
      aData.forEach(function (row) {
        var val = row && row[sField];
        if (val !== undefined && val !== null && val !== "" && !seen[val]) {
          seen[val] = true;
          aDistinct.push({ text: String(val) });
        }
      });

      // Sort alphabetically
      aDistinct.sort(function (a, b) {
        return a.text.localeCompare(b.text, undefined, { sensitivity: "base" });
      });

      // Provide to dialog via named model "vh"
      var oVHModel = new JSONModel({ title: sTitle, items: aDistinct });

      var oView = this.getView();
      if (!this._pValueHelp) {
        this._pValueHelp = Fragment.load({
          id: oView.getId(),
          name: "app.tablesearch.fragments.ValueHelp",
          controller: this
        }).then(function (oDialog) {
          oView.addDependent(oDialog);
          return oDialog; // IMPORTANT
        });
      }

      this._pValueHelp.then(function (oDialog) {
        oDialog.setModel(oVHModel, "vh");
        var oBinding = oDialog.getBinding("items");
        if (oBinding) { oBinding.filter([]); } // clear any previous search filter
        oDialog.open();
      });
    },

    onVHSearch: function (oEvent) {
      var sQuery = oEvent.getParameter("value") || "";
      var oBinding = oEvent.getSource().getBinding("items");
      var aFilters = [];
      if (sQuery) {
        aFilters.push(new Filter("text", FilterOperator.Contains, sQuery));
      }
      oBinding.filter(aFilters);
    },

    onVHConfirm: function (oEvent) {
      var oItem = oEvent.getParameter("selectedItem");
      if (oItem && this._vhContext && this._vhContext.input) {
        // Set selected value into the source input
        var sChosen = oItem.getTitle();
        var oSrcInput = this._vhContext.input;
        oSrcInput.setValue(sChosen);

        // 👉 Clear all OTHER inputs so the next search can be done on another field
        //    We detect the suffix (e.g., inAirline/dlgAirline) to preserve only this field.
        var sSuffix =
          oSrcInput.getId().endsWith("inAirline") ? "inAirline" :
          oSrcInput.getId().endsWith("dlgAirline") ? "dlgAirline" :
          oSrcInput.getId().endsWith("inConn")    ? "inConn"    :
          oSrcInput.getId().endsWith("dlgConn")   ? "dlgConn"   :
          oSrcInput.getId().endsWith("inDepart")  ? "inDepart"  :
          oSrcInput.getId().endsWith("dlgDepart") ? "dlgDepart" :
          oSrcInput.getId().endsWith("inArrival") ? "inArrival" :
          oSrcInput.getId().endsWith("dlgArrival")? "dlgArrival": "";

        this._clearOtherInputs(sSuffix);
      }
      this._vhContext = null;
    },

    onVHCancel: function () {
      this._vhContext = null;
    },

    /* -----------------------------------------------
       Go: apply filters (from inline inputs)
       ----------------------------------------------- */
    onSearch: function () {
      var sAirline = (this.byId("inAirline")?.getValue() || "").trim();
      var sConn    = (this.byId("inConn")?.getValue() || "").trim();
      var sDepart  = (this.byId("inDepart")?.getValue() || "").trim();
      var sArrival = (this.byId("inArrival")?.getValue() || "").trim();

      var aFilters = [];
      if (sAirline) aFilters.push(new Filter("airline", FilterOperator.Contains, sAirline));
      if (sConn)    aFilters.push(new Filter("connectionNumber", FilterOperator.Contains, sConn));
      if (sDepart)  aFilters.push(new Filter("departCity", FilterOperator.Contains, sDepart));
      if (sArrival) aFilters.push(new Filter("arrivalCity", FilterOperator.Contains, sArrival));

      var oBinding = this.byId("airlineTable")?.getBinding("items");
      if (oBinding) { oBinding.filter(aFilters); }

      // 👉 After applying, clear inline inputs so user can search another field afresh
      this._clearInlineInputs();
    },

    /* -----------------------------------------------
       Adapt Filters dialog open / cancel / go
       ----------------------------------------------- */
    openFilterFragment: function () {
      var oView = this.getView();
      if (!this._pDialog) {
        this._pDialog = Fragment.load({
          id: oView.getId(),
          name: "app.tablesearch.fragments.Filter",
          controller: this
        }).then(function (oDialog) {
          oView.addDependent(oDialog);
          return oDialog;
        });
      }
      this._pDialog.then(function (oDialog) { oDialog.open(); });
    },

    onFragmentCancel: function () {
      const oDlg = this.byId("filterDialog"); // Works only if fragment was loaded with id: viewId
      if (oDlg) {
        oDlg.close();
      } else {
        // Fallback (in case fragment wasn't prefixed with View ID)
        const oView = this.getView();
        const oDialog = sap.ui.core.Fragment.byId(oView.getId(), "filterDialog");
        if (oDialog) oDialog.close();
      }
    },

    onFragmentGo: function () {
      const byId = this.byId.bind(this);

      // Read values from dialog inputs
      const sAirline = (byId("dlgAirline")?.getValue() || "").trim();
      const sConn    = (byId("dlgConn")?.getValue() || "").trim();
      const sDepart  = (byId("dlgDepart")?.getValue() || "").trim();
      const sArrival = (byId("dlgArrival")?.getValue() || "").trim();

      // Optionally sync values back to inline inputs (so both places reflect same values)
      byId("inAirline")?.setValue(sAirline);
      byId("inConn")?.setValue(sConn);
      byId("inDepart")?.setValue(sDepart);
      byId("inArrival")?.setValue(sArrival);

      // Build filters
      const aFilters = [];
      if (sAirline) aFilters.push(new Filter("airline", FilterOperator.Contains, sAirline));
      if (sConn)    aFilters.push(new Filter("connectionNumber", FilterOperator.Contains, sConn));
      if (sDepart)  aFilters.push(new Filter("departCity", FilterOperator.Contains, sDepart));
      if (sArrival) aFilters.push(new Filter("arrivalCity", FilterOperator.Contains, sArrival));

      // Apply to table
      const oBinding = byId("airlineTable")?.getBinding("items");
      if (oBinding) { oBinding.filter(aFilters); }

      // Close dialog
      const oDlg = byId("filterDialog") || sap.ui.core.Fragment.byId(this.getView().getId(), "filterDialog");
      if (oDlg) oDlg.close();

      // 👉 Clear the dialog inputs after apply so next time starts fresh
      this._clearDialogInputs();

      // 👉 If you ALSO want to clear inline inputs after dialog Go, uncomment:
      // this._clearInlineInputs();
    }

  });
});