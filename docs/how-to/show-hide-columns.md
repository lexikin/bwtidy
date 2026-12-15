# Show or hide columns

The column chooser shows or hides the columns of the current view and picks
the columns for a merge. All offers columns from the whole vault.
Each type view offers its own fields and the common columns. The checkbox
on the left of a column shows or hides it. The box on the right selects the
column for a merge where possible.

This page hides `login.username` and the rest of the Login group, then picks
`fields.user password` and `fields.User password` for a merge. Those two
custom fields are on the items Media PC and ThinkPad X1. Hiding a column
changes nothing in the vault.

## Show or hide a column

1. In All click the Columns cog ① below the grid. Click Show all to
   start with every column visible.

    ![The column chooser open above the outlined Columns cog with its three view switches and the Login group in view](../images/column-chooser-open.png)

2. Untick `login.username` ① in the Login group. The grid hides the column.
   The tooltip of the cog ② now says Columns (1 hidden).

    ![The column chooser with login.username unticked and outlined as 1 and the Columns cog outlined as 2](../images/column-chooser-hide-column.png)

3. The heading of the Login group ① is now half checked, as some of its
   columns are shown. Click it to hide the columns of the group still shown.
   A heading is checked while every column of the group is shown, and a
   click on an unchecked heading shows the whole group.

    ![The column chooser with the half checked heading of the Login group outlined as 1](../images/column-chooser-hide-group.png)

4. Click Show all ① to show every column in the chooser.

    ![The column chooser with every Login column hidden and the Show all button outlined as 1](../images/column-chooser-show-all.png)

`name` is always shown and its checkbox cannot be changed. Hide empty columns
in the chooser hides columns with no value in the shown rows. Hide rare
field columns hides columns that Rare fields has taken in (see
[Cells](../reference/ui.md#cells)). That switch turns on once N is above 0
and stays disabled while Rare fields is off. The count on the cog and Show
all apply to the columns controlled by the checkboxes.

## Select columns for a merge

The box on the right of a column selects it for Merge selected columns at the
bottom of the chooser. It does not show or hide anything. A column that
cannot be merged has no such box. That holds for every column of the Item
group and for a list column such as `login.uris`.
Its tooltip, Select for merge, opens on its left, so it never hides the box
of the column below.

1. Type `user password` in Find column ①. The list narrows to the columns
   whose names hold what you type, in any letter case. A group's heading then
   counts and acts on the listed columns only.

    ![The column chooser with user password typed in Find column, outlined as 1, and only fields.user password and fields.User password listed under Custom fields](../images/column-chooser-find.png)

2. Tick the box on the right of `fields.User password` ① and of
   `fields.user password` ②. Merge selected columns ③ stays off until you
   have ticked two or more. Click it.

    ![The column chooser with the rows of fields.User password and fields.user password with their merge boxes ticked and outlined as 1 and 2 and Merge selected columns outlined as 3](../images/column-chooser-select-merge.png)

3. In Merge columns, pick `fields.User password` as the Target column ①. The
   values of the other column move into it. The dialog says how many items
   that changes. Click Merge ②, or Cancel to leave the columns as they are.

    ![The Merge columns dialog with fields.User password as the Target column outlined as 1 and the Merge button outlined as 2](../images/column-chooser-merge-dialog.png)

For an item with a value in more than one of the columns you then choose
which one it keeps. The merge waits in the queue like any other edit (see
[How edits are saved](../explanation/edits.md)).

Clear unticks every box on the right. Select for merge in a column's header
menu ticks the same box and Deselect for merge unticks it (see
[Header menu](../reference/ui.md#header-menu)).
